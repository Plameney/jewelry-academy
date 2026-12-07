const COURSES = [COURSE_DNA, COURSE_ROLE, COURSE_SALES, COURSE_SERVICE, COURSE_OBJ, COURSE_CONSTR, COURSE_METALS, COURSE_STONES, COURSE_STYLE, ...BRAND_COURSES];
const FINAL = {id:'final', title:'Итоговая аттестация', side:'Модуль 7 · Аттестация', pass:0.8, lessons:[], test:[],
  intro:'Вопросы собираются случайно из всех курсов: бренд и роль, продажи, продукт, стиль и бренды галереи.',
  parts:[{from:['dna','role'], n:8},{from:['sales','service','obj'], n:10},{from:['constr','metals','stones'], n:8},{from:['style'], n:4},{from:['brintro','bravant','brdiam','brcolor','brgold','brsilver'], n:6}]};
