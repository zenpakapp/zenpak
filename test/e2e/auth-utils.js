import { testRoot } from './utils';
import config from 'config';
import { MongoClient } from 'mongodb';

export async function getSharedUser(request) {
    const password = 'testtest';
    const username = 'testuser';
    const email = 'testuser@lighterpack.com';

    // Registration sets a session cookie. Keep it out of the browser being tested.
    const response = await request.post(`${testRoot}register`, {
        data: { username, email, password },
    });
    if (!response.ok()) {
        const { errors } = await response.json();
        const alreadyExists = response.status() === 400 && errors?.some(
            ({ field, message }) => field === 'username' && message === 'That username already exists, please pick a different username.',
        );
        if (!alreadyExists) throw new Error(`Could not register the shared test user (HTTP ${response.status()})`);
    }

    return { username, password, email };
}

export async function registerUser(page, username, password, email) {
    await page.goto(new URL('/welcome', testRoot).href);

    await page.fill('.lpRegister input[name="username"]', username);
    await page.fill('.lpRegister input[name="email"]', email);
    await page.fill('.lpRegister input[name="password"]', password);
    await page.fill('.lpRegister input[name="passwordConfirm"]', password);
    await page.getByRole('button').filter({hasText: 'Register'}).click();
    await page.getByRole('button', { name: /Custom list/ }).click();
}

export async function verifyUserEmail(username) {
    const databaseUrl = config.get('databaseUrl');
    const client = new MongoClient(`mongodb://${databaseUrl}`);
    const dbName = databaseUrl.split('/').pop();

    try {
        await client.connect();
        const users = client.db(dbName).collection('users');
        for (let attempt = 0; attempt < 20; attempt++) {
            const result = await users.updateOne(
                { username },
                { $set: { emailVerified: true }, $unset: { emailVerifyToken: '' } },
            );
            if (result.matchedCount > 0) return;
            await new Promise((resolve) => setTimeout(resolve, 250));
        }
        throw new Error(`Unable to verify test user ${username}`);
    } finally {
        await client.close();
    }
}

// Gives a test account a plan straight in the database, like an offer from moderation would.
export async function grantPlan(username, plan) {
    const databaseUrl = config.get('databaseUrl');
    const client = new MongoClient(`mongodb://${databaseUrl}`);
    const dbName = databaseUrl.split('/').pop();

    try {
        await client.connect();
        const result = await client.db(dbName).collection('users').updateOne(
            { username },
            { $set: { 'library.entitlements.plan': plan } },
        );
        if (result.matchedCount === 0) throw new Error(`Unable to grant a plan to ${username}`);
    } finally {
        await client.close();
    }
}

export async function registerUserWithTemplate(page, username, password, email, templateName) {
    await page.goto(testRoot);

    await page.fill('.lpRegister input[name="username"]', username);
    await page.fill('.lpRegister input[name="email"]', email);
    await page.fill('.lpRegister input[name="password"]', password);
    await page.fill('.lpRegister input[name="passwordConfirm"]', password);
    await page.getByRole('button').filter({hasText: 'Register'}).click();
    const templateCard = page.getByText(templateName, { exact: true });
    await templateCard.waitFor();
    await templateCard.locator('..').click();
}

// The CSV input lives in a lazily loaded dialog: open it from the "New list" flyout and
// answer the native file chooser it triggers.
export async function importCsvFile(page, csvPath) {
    const fileChooser = page.waitForEvent('filechooser');
    await page.locator('.listContainerHeader a.lpAdd').first().hover();
    await page.getByRole('button', { name: 'Import a CSV file' }).click();
    await (await fileChooser).setFiles(csvPath);
}

export async function loginUser(page, username, password) {
    await page.goto(new URL('/welcome', testRoot).href);
    await submitLogin(page, username, password);
}

export async function submitLogin(page, username, password) {
    await page.fill('.signin input[name="username"]', username);
    await page.fill('.signin input[name="password"]', password);
    await page.getByRole('button').filter({hasText: 'Sign in'}).click();
}

export async function logoutUser(page) { 
    await page.locator('.accountDropdownName').hover();
    await page.getByText('Sign out').click();
}

// The row has no optional toggle: "Option" is in the item details. Opens them, sets it, saves.
export async function setOptionalFromDetails(page, row, on = true) {
    await row.hover();
    await row.locator('.lpEdit').click();
    const dialog = page.locator('#itemDetailDialog');
    await dialog.waitFor({ state: 'visible' });
    const box = dialog.getByLabel('Option', { exact: true });
    if ((await box.isChecked()) !== on) await box.setChecked(on);
    await dialog.locator('.itemDetailEditFooter .lpButton').click();
    await dialog.waitFor({ state: 'hidden' });
}
