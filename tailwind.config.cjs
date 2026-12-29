// 정적 CSS(styles.css) 재생성:
//   npx --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i styles.src.css -o styles.css --minify
// CDN(cdn.tailwindcss.com) 대신 빌드된 styles.css를 직접 배포합니다.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './admin.html', './app.js'],
  theme: {
    extend: {
      colors: {
        cream: '#FBF6EF',
        forest: '#B86F4B',
        'forest-dark': '#945338',
        sage: '#F5E8DD',
        'sage-border': '#E9D6C8',
        ink: '#342923',
        muted: '#796B60'
      },
      fontFamily: {
        sans: ['"Noto Sans KR"', 'Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
