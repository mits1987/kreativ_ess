module.exports = {
  plugins: {
    'postcss-import': {
      root: 'public/css',
      path: ['public/css'],
    },
    'postcss-nested': {},
    'postcss-preset-env': {
      stage: 3,
      features: {
        'nesting-rules': true,
        'custom-properties': true,
        'color-function': true,
        'oklab-function': true,
        'light-dark-function': true,
      },
      autoprefixer: {
        flexbox: 'no-2009',
        grid: 'autoplace',
      },
    },
    ...(process.env.NODE_ENV === 'production'
      ? {
          cssnano: {
            preset: 'advanced',
            reduceIdents: false,
            zindex: false,
            discardComments: { removeAll: true },
            svgo: { plugins: [{ name: 'removeViewBox', active: false }] },
          },
        }
      : {}),
  },
};