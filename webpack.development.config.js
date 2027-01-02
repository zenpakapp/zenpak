const path = require('path');
const webpack = require('webpack');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const { VueLoaderPlugin } = require('vue-loader');

const devServerHost = process.env.DEV_SERVER_HOST || '127.0.0.1';
const devServerPort = Number.parseInt(process.env.DEV_SERVER_PORT || '8080', 10);

const vueFeatureFlags = {
    __VUE_OPTIONS_API__: JSON.stringify(true),
    __VUE_PROD_DEVTOOLS__: JSON.stringify(false),
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: JSON.stringify(false),
};

module.exports = {
    mode: 'development',
    entry: {
        app: [
            './client/css/lighterpack.scss',
            './client/lighterpack.js',
        ],
        share: [
            './public/js/share.js',
            './client/css/share.scss',
        ],
    },
    output: {
        path: path.resolve(__dirname, './dist'),
        publicPath: '/dist/',
        filename: '[name].js',
    },
    module: {
        rules: [
            {
                test: /\.vue$/,
                loader: 'vue-loader',
            },
            {
                test: /\.(png|jpg|gif|svg)$/,
                type: 'asset/resource',
                generator: {
                    filename: '[name][ext]?[hash]',
                },
            },
            {
                test: /\.scss$/,
                use: [
                    {
                        loader: MiniCssExtractPlugin.loader,
                    },
                    'css-loader',
                    {
                        loader: 'sass-loader',
                        options: {
                            implementation: require('sass'),
                        },
                    },
                ],
            },
        ],
    },
    resolve: {},
    devServer: {
        host: devServerHost,
        port: devServerPort,
        allowedHosts: 'all',
        historyApiFallback: true,
        hot: false,
        client: false,
        devMiddleware: {
            publicPath: '/dist/',
            stats: {
                cached: false,
                cachedAssets: false,
                colors: { level: 2 },
            },
        },
        watchFiles: {
            options: {
                aggregateTimeout: 300,
                poll: 1000,
            },
        },
    },
    performance: {
        hints: false,
    },
    plugins: [
        new VueLoaderPlugin(),
        new webpack.DefinePlugin(vueFeatureFlags),
        new MiniCssExtractPlugin({
            filename: '[name].css',
            chunkFilename: '[name].css',
        }),
    ],
};
