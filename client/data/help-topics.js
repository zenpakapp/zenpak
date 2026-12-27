// The questions of the /help page, in order. The id is the anchor sent to people (/help#import): never
// change one that is online. The text lives in the locale files, under help.<key>Q and help.<key>A.
export const HELP_TOPICS = [
    { id: 'first-list', key: 'firstList' },
    { id: 'import', key: 'import' },
    { id: 'weights', key: 'weights' },
    { id: 'quantities', key: 'quantities' },
    { id: 'library', key: 'library' },
    { id: 'packing', key: 'packing' },
    { id: 'sharing', key: 'sharing' },
    { id: 'copies', key: 'copies' },
    { id: 'plans', key: 'plans', link: { href: '/pricing', label: 'dash.footerPricing' } },
    { id: 'my-data', key: 'myData', link: { href: '/privacy', label: 'dash.footerPrivacy' } },
];

// The answers name buttons and menus of the app through these, so a renamed button is renamed here too.
export const HELP_LABELS = {
    newList: 'library.addNewList',
    importLighterpack: 'library.importFromLighterpack',
    importCsv: 'library.importCSV',
    pasteList: 'library.pasteGearList',
    baseWeight: 'public.baseWeight',
    packWeight: 'public.packWeight',
    pack: 'list.packThis',
    share: 'share.share',
    private: 'share.private',
    unlisted: 'share.unlisted',
    public: 'share.public',
    publicSearch: 'share.publicSearch',
    publish: 'share.publish',
    allowCopy: 'public.allowCopy',
    hideSource: 'dash.hideSourceListInfo',
    accountSettings: 'dash.accountSettings',
    downloadData: 'acct.downloadMyData',
    downloadBackup: 'acct.downloadBackup',
    exportCsv: 'share.exportToCsv',
    deleteAccount: 'acct.deleteAccount',
};
