// Wording of the account emails (verify the address, reset the password, find the username), one
// block per language. de and es are to be read by a native. {user} is the username.
const TEXTS = {
    en: {
        greeting: 'Hi {user},',
        hello: 'Hi,',
        linkHint: 'If the button does not work, copy this link:',
        signature: 'The ZenPak team',
        verify: {
            subject: 'Verify your ZenPak email',
            title: 'Verify your email',
            intro: 'Confirm this address to publish your gear lists and protect your ZenPak account.',
            button: 'Verify my email →',
            note: 'Didn\'t create a ZenPak account? Ignore this email.',
        },
        reset: {
            subject: 'Reset your ZenPak password',
            title: 'Lost your bearings?',
            intro: 'It happens on every adventure. Click below to set a new password — the link expires in 1 hour.',
            button: 'Find your way back →',
            note: 'Didn\'t request this? Ignore this email — your password won\'t change.',
        },
        username: {
            subject: 'Your ZenPak username',
            title: 'Found it in the side pocket',
            intro: 'Here\'s the username tied to this email:',
            button: 'Back to your pack →',
            note: 'Didn\'t request this? Ignore this email.',
        },
    },
    fr: {
        greeting: 'Bonjour {user},',
        hello: 'Bonjour,',
        linkHint: 'Si le bouton ne fonctionne pas, copiez ce lien :',
        signature: 'L’équipe ZenPak',
        verify: {
            subject: 'Confirmez votre e-mail ZenPak',
            title: 'Confirmez votre e-mail',
            intro: 'Confirmez cette adresse pour publier vos listes et protéger votre compte ZenPak.',
            button: 'Confirmer mon e-mail →',
            note: 'Vous n’avez pas créé de compte ZenPak ? Ignorez cet e-mail.',
        },
        reset: {
            subject: 'Réinitialisez votre mot de passe ZenPak',
            title: 'Vous avez perdu le nord ?',
            intro: 'Ça arrive à chaque aventure. Cliquez ci-dessous pour choisir un nouveau mot de passe. Le lien expire dans 1 heure.',
            button: 'Retrouver mon chemin →',
            note: 'Vous n’avez rien demandé ? Ignorez cet e-mail : votre mot de passe ne changera pas.',
        },
        username: {
            subject: 'Votre nom d’utilisateur ZenPak',
            title: 'Retrouvé dans la poche du sac',
            intro: 'Voici le nom d’utilisateur lié à cet e-mail :',
            button: 'Retour à votre sac →',
            note: 'Vous n’avez rien demandé ? Ignorez cet e-mail.',
        },
    },
    de: {
        greeting: 'Hallo {user},',
        hello: 'Hallo,',
        linkHint: 'Falls der Button nicht funktioniert, kopiere diesen Link:',
        signature: 'Das ZenPak-Team',
        verify: {
            subject: 'Bestätige deine ZenPak-E-Mail',
            title: 'Bestätige deine E-Mail',
            intro: 'Bestätige diese Adresse, um deine Listen zu veröffentlichen und dein ZenPak-Konto zu schützen.',
            button: 'E-Mail bestätigen →',
            note: 'Du hast kein ZenPak-Konto erstellt? Ignoriere diese E-Mail.',
        },
        reset: {
            subject: 'Setze dein ZenPak-Passwort zurück',
            title: 'Orientierung verloren?',
            intro: 'Das passiert auf jedem Abenteuer. Klicke unten, um ein neues Passwort festzulegen. Der Link läuft in 1 Stunde ab.',
            button: 'Zurück auf Kurs →',
            note: 'Nicht angefordert? Ignoriere diese E-Mail, dein Passwort bleibt unverändert.',
        },
        username: {
            subject: 'Dein ZenPak-Benutzername',
            title: 'In der Seitentasche gefunden',
            intro: 'Das ist der Benutzername zu dieser E-Mail:',
            button: 'Zurück zu deinem Rucksack →',
            note: 'Nicht angefordert? Ignoriere diese E-Mail.',
        },
    },
    es: {
        greeting: 'Hola {user},',
        hello: 'Hola,',
        linkHint: 'Si el botón no funciona, copia este enlace:',
        signature: 'El equipo de ZenPak',
        verify: {
            subject: 'Verifica tu correo de ZenPak',
            title: 'Verifica tu correo',
            intro: 'Confirma esta dirección para publicar tus listas y proteger tu cuenta de ZenPak.',
            button: 'Verificar mi correo →',
            note: '¿No creaste una cuenta de ZenPak? Ignora este correo.',
        },
        reset: {
            subject: 'Restablece tu contraseña de ZenPak',
            title: '¿Perdiste el rumbo?',
            intro: 'Pasa en toda aventura. Haz clic abajo para elegir una nueva contraseña. El enlace caduca en 1 hora.',
            button: 'Retomar el camino →',
            note: '¿No lo pediste? Ignora este correo: tu contraseña no cambiará.',
        },
        username: {
            subject: 'Tu nombre de usuario de ZenPak',
            title: 'Encontrado en el bolsillo lateral',
            intro: 'Este es el nombre de usuario vinculado a este correo:',
            button: 'Volver a tu mochila →',
            note: '¿No lo pediste? Ignora este correo.',
        },
    },
};

module.exports = { TEXTS };
