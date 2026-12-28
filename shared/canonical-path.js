// The one address of a page for search engines and share menus. A visitor who is not signed in is sent from
// "/" to /welcome by the app, and the sign-in addresses open the same page: all of them are the home page.
const HOME_PATHS = ['/welcome', '/signin', '/signin/reset-password', '/signin/forgot-username', '/register'];

function canonicalPath(pathname) {
    const path = pathname.replace(/\/+$/, '') || '/';
    return HOME_PATHS.includes(path) ? '/' : path;
}

module.exports = { canonicalPath };
