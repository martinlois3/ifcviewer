import path from 'path'
import { fileURLToPath } from 'url'
import { VueLoaderPlugin } from 'vue-loader'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export default {
	mode: process.env.NODE_ENV || 'development',

	entry: {
		ifcviewer: './src/js/main.js',
		'ifcviewer-public': './src/js/public.js',
	},

	output: {
		path: path.resolve(__dirname, 'js'),
		filename: '[name].js',
		clean: false,
	},

	module: {
		rules: [
			{
				test: /\.vue$/,
				loader: 'vue-loader',
			},
			{
				test: /\.js$/,
				exclude: /node_modules/,
				use: {
					loader: 'babel-loader',
				},
			},
			{
				test: /\.css$/,
				use: [
					'vue-style-loader',
					'css-loader',
				],
			},
		],
	},

	resolve: {
		extensions: ['.js', '.vue'],
	},

	plugins: [
		new VueLoaderPlugin(),
	],

	devtool: 'source-map',
}
