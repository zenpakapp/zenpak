const documentId = '_id';

module.exports = {
    env: {
        browser: true,
        commonjs: true,
        es6: true,
        node: true,
    },
    extends: [
        'airbnb-base',
        'plugin:vue/recommended',
    ],
    parserOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
    },
    globals: {
        bus: true, // TODO: reduce reliance on bus and remove this from window.
    },
    rules: {
        'consistent-return': 'off', // Investigate
        'func-names': 'off', // TODO
        'gard-for-in': 'off', // TODO
        indent: ['error', 4], // Stylistic preference
        'max-len': 'off', // TODO
        'no-shadow': 'off', // TODO
        'no-param-reassign': 'off', // TODO
        'no-underscore-dangle': ['error', { allow: [documentId] }],
        'no-plusplus': 'off', // TODO
        'prefer-destructuring': 'off', // TODO
        'vue/html-indent': ['error', 4], // Stylistic preference
        'vue/max-attributes-per-line': 'off', // Investigate
    },
    overrides: [
        {
            files: ['client/**/*.{js,vue}'],
            rules: {
                'no-underscore-dangle': ['error', {
                    allow: [documentId, '_isNew', '_outsideHandler', '_returnFocus', '__lpClickOutside'],
                }],
            },
        },
        {
            files: ['server/**/*.js'],
            rules: {
                'no-underscore-dangle': ['error', {
                    allow: [documentId, '_db', '_client', '_json'],
                }],
            },
        },
        {
            files: ['server/**/*.js', 'scripts/**/*.js'],
            rules: {
                'no-console': 'off',
                // Node supports for...of natively, including sequential async work.
                'no-restricted-syntax': [
                    'error',
                    {
                        selector: 'ForInStatement',
                        message: 'Use Object.keys, Object.values, or Object.entries to iterate over own properties.',
                    },
                    'LabeledStatement',
                    'WithStatement',
                ],
            },
        },
        {
            // The gear matcher unit test loads this ES module directly in Node.
            files: ['client/composables/useGearMatcher.js'],
            rules: {
                'import/extensions': ['error', 'ignorePackages'],
            },
        },
    ],
};
