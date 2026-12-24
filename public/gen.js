/* Mr Ibrahim's Maths World — activity generator.
 * Pure code, no AI: reads the text found in a lesson (title, notes, PDF text, photo OCR),
 * detects maths topics, worked equations and definitions, and builds mini activities.
 * window.MathGen = { analyse, generate, practiceFrom, keyPoints, TOPICS }
 */
(function () {
  'use strict';
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uid = () => 'a' + Math.random().toString(36).slice(2, 9);
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
  const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
  const fmt = (x) => (Number.isInteger(x) ? String(x) : String(round(x, 3)));
  const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

  /* ---------- numeric multiple choice helpers ---------- */
  function numOptions(ans, extra = []) {
    const set = new Set([fmt(ans)]);
    for (const e of extra) if (Number.isFinite(e) && set.size < 4) set.add(fmt(e));
    const step = Math.max(1, Math.round(Math.abs(ans) * 0.1)) * (Number.isInteger(ans) ? 1 : 0.1);
    let k = 1;
    while (set.size < 4 && k < 40) { const c = round(ans + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step, 3); if (c !== ans) set.add(fmt(c)); k++; }
    const opts = shuffle([...set]);
    return { options: opts, answer: opts.indexOf(fmt(ans)) };
  }
  const L = (lang, en, ar) => (lang === 'ar' ? ar : en);

  /* ---------- topics: keywords, a rule for the key-points sheet, and a generator ---------- */
  // lvl: 1 = grade 4, 2 = grade 5, 3 = grade 6, 4 = grade 8
  const TOPICS = {
    addition: {
      en: 'Addition', ar: 'الجمع',
      kw: [/\badd(ition|ing|s)?\b/i, /\bsum\b/i, /\bplus\b/i, /\btotal\b/i, /جمع|المجموع/],
      rule: ['Line up the place values, add from the ones, and carry when a column reaches 10.', 'رتّب الأعداد حسب المنازل، واجمع من الآحاد، واحمل عندما يصل العمود إلى 10.'],
      gen(lvl, lang) {
        const m = [99, 999, 9999, 99999][lvl - 1]; const a = R(10, m), b = R(10, m), ans = a + b;
        return { kind: 'input', q: `${a} + ${b} = ?`, answer: ans, hint: L(lang, 'Add the ones first, then the tens, and carry if needed.', 'اجمع الآحاد أولاً ثم العشرات، واحمل عند الحاجة.'), explain: `${a} + ${b} = ${ans}`, seed: { op: '+', a, b } };
      },
    },
    subtraction: {
      en: 'Subtraction', ar: 'الطرح',
      kw: [/\bsubtract(ion|ing)?\b/i, /\bminus\b/i, /\bdifference\b/i, /\btake away\b/i, /طرح|الفرق/],
      rule: ['Subtract from the ones; borrow from the next column when the top digit is smaller.', 'اطرح من الآحاد، واستلف من المنزلة التالية عندما يكون الرقم العلوي أصغر.'],
      gen(lvl, lang) {
        const m = [99, 999, 9999, 99999][lvl - 1]; let a = R(20, m), b = R(10, m); if (b > a) [a, b] = [b, a]; const ans = a - b;
        const o = numOptions(ans, [b - a, a + b]);
        return { kind: 'mcq', q: `${a} − ${b} = ?`, ...o, hint: L(lang, 'Borrow when the top digit is smaller.', 'استلف عندما يكون الرقم العلوي أصغر.'), explain: `${a} − ${b} = ${ans}`, seed: { op: '-', a, b } };
      },
    },
    multiplication: {
      en: 'Multiplication', ar: 'الضرب',
      kw: [/\bmultipl(y|ication|ied)\b/i, /\btimes\b/i, /\bproduct\b/i, /\d\s*[×x*]\s*\d/, /ضرب|جداء/],
      rule: ['Multiplication is repeated addition: 4 × 3 = 3 + 3 + 3 + 3.', 'الضرب جمع متكرر: 4 × 3 = 3 + 3 + 3 + 3.'],
      gen(lvl, lang) {
        const [a, b] = lvl === 1 ? [R(2, 10), R(2, 10)] : lvl === 2 ? [R(11, 99), R(2, 9)] : [R(11, 99), R(11, 30)]; const ans = a * b;
        if (Math.random() < 0.5) return { kind: 'input', q: `${a} × ${b} = ?`, answer: ans, hint: L(lang, 'Split one number into tens and ones, multiply each part, then add.', 'جزّئ العدد إلى عشرات وآحاد ثم اضرب كل جزء واجمع.'), explain: `${a} × ${b} = ${ans}`, seed: { op: '*', a, b } };
        const o = numOptions(ans, [a + b, ans + a, ans - b]);
        return { kind: 'mcq', q: `${a} × ${b} = ?`, ...o, hint: L(lang, 'Multiply the tens and the ones separately, then add.', 'اضرب العشرات والآحاد كلاً على حدة ثم اجمع.'), explain: `${a} × ${b} = ${ans}`, seed: { op: '*', a, b } };
      },
    },
    division: {
      en: 'Division', ar: 'القسمة',
      kw: [/\bdivi(de|sion|ded)\b/i, /\bquotient\b/i, /\bremainder\b/i, /÷/, /قسمة|خارج القسمة|باقي/],
      rule: ['Division shares equally; check it with multiplication: 24 ÷ 6 = 4 because 6 × 4 = 24.', 'القسمة توزيع متساوٍ؛ تحقّق منها بالضرب: 24 ÷ 6 = 4 لأن 6 × 4 = 24.'],
      gen(lvl, lang) {
        const b = R(2, lvl === 1 ? 10 : 12), ans = R(2, [10, 25, 60, 120][lvl - 1]), a = b * ans; const o = numOptions(ans, [ans * 2, a - b]);
        return { kind: 'mcq', q: `${a} ÷ ${b} = ?`, ...o, hint: L(lang, `Which number times ${b} gives ${a}?`, `ما العدد الذي إذا ضُرب في ${b} أعطى ${a}؟`), explain: `${b} × ${ans} = ${a}, so ${a} ÷ ${b} = ${ans}`, seed: { op: '/', a, b } };
      },
    },
    fractions: {
      en: 'Fractions', ar: 'الكسور',
      kw: [/\bfraction/i, /\bnumerator\b/i, /\bdenominator\b/i, /\b\d{1,2}\s*\/\s*\d{1,2}\b/, /كسر|كسور|البسط|المقام/],
      rule: ['Simplify by dividing the numerator and denominator by the same number. Add like fractions by adding numerators.', 'بسّط الكسر بقسمة البسط والمقام على العدد نفسه. لجمع كسرين لهما المقام نفسه اجمع البسطين.'],
      gen(lvl, lang) {
        const t = R(0, 3);
        if (t === 0) { const d = R(3, 12), a = R(1, d - 1), b = R(1, d - a); const n = a + b, g = gcd(n, d);
          return { kind: 'mcq', q: `${a}/${d} + ${b}/${d} = ?`, ...txtOptions(`${n / g}/${d / g}`, [`${n}/${d + d}`, `${a + b}/${d * 2}`, `${n + 1}/${d}`]), hint: L(lang, 'Same denominator: add the numerators only.', 'المقام نفسه: اجمع البسطين فقط.'), explain: `${a}/${d} + ${b}/${d} = ${n}/${d}${g > 1 ? ` = ${n / g}/${d / g}` : ''}` }; }
        if (t === 1) { const k = R(2, 6), n = R(1, 5), d = R(n + 1, 9), g = gcd(n, d), N = (n / g) * k, D = (d / g) * k;
          return { kind: 'mcq', q: L(lang, `Simplify ${N}/${D}`, `بسّط الكسر ${N}/${D}`), ...txtOptions(`${n / g}/${d / g}`, [`${N / k}/${D}`, `${n / g + 1}/${d / g}`, `${N}/${D / k}`]), hint: L(lang, `Divide the top and bottom by ${k}.`, `اقسم البسط والمقام على ${k}.`), explain: `${N} ÷ ${k} = ${N / k}, ${D} ÷ ${k} = ${D / k}` }; }
        if (t === 2) { const d = pick([2, 3, 4, 5, 10]), n = R(1, d - 1), m = d * R(2, 12), ans = (m / d) * n;
          return { kind: 'input', q: L(lang, `${n}/${d} of ${m} = ?`, `${n}/${d} من ${m} = ؟`), answer: ans, hint: L(lang, `Divide ${m} by ${d}, then multiply by ${n}.`, `اقسم ${m} على ${d} ثم اضرب في ${n}.`), explain: `${m} ÷ ${d} = ${m / d}, × ${n} = ${ans}` }; }
        const d1 = R(2, 9), d2 = R(2, 9), n1 = R(1, d1 - 1 || 1), n2 = R(1, d2 - 1 || 1); if (n1 / d1 === n2 / d2) return this.gen(lvl, lang);
        const big = n1 / d1 > n2 / d2;
        return { kind: 'tf', q: L(lang, `${n1}/${d1} is bigger than ${n2}/${d2}`, `${n1}/${d1} أكبر من ${n2}/${d2}`), answer: big, hint: L(lang, 'Change both to decimals, or use a common denominator.', 'حوّل الكسرين إلى عشريين أو وحّد المقامين.'), explain: `${n1}/${d1} ≈ ${round(n1 / d1)}, ${n2}/${d2} ≈ ${round(n2 / d2)}` };
      },
    },
    decimals: {
      en: 'Decimals', ar: 'الأعداد العشرية',
      kw: [/\bdecimal/i, /\btenths?\b/i, /\bhundredths?\b/i, /\b\d+\.\d+\b/, /عشري|أعشار|أجزاء من مئة/],
      rule: ['Line up the decimal points before adding or subtracting.', 'رتّب الفواصل العشرية تحت بعضها قبل الجمع أو الطرح.'],
      gen(lvl, lang) {
        if (Math.random() < 0.5) { const a = round(R(10, 999) / 10, 1), b = round(R(10, 999) / 100, 2), ans = round(a + b, 2);
          return { kind: 'input', q: `${a} + ${b} = ?`, answer: ans, hint: L(lang, 'Line up the decimal points.', 'رتّب الفواصل العشرية.'), explain: `${a} + ${b} = ${ans}` }; }
        const x = round(R(100, 9999) / 100, 2), ans = Math.round(x);
        return { kind: 'mcq', q: L(lang, `Round ${x} to the nearest whole number`, `قرّب ${x} إلى أقرب عدد صحيح`), ...numOptions(ans, [Math.floor(x) === ans ? ans + 1 : ans - 1]), hint: L(lang, 'Look at the tenths digit: 5 or more rounds up.', 'انظر إلى رقم الأعشار: 5 فأكثر نقرّب للأعلى.'), explain: `${x} → ${ans}` };
      },
    },
    percent: {
      en: 'Percentages', ar: 'النسبة المئوية',
      kw: [/\bper\s?cent/i, /%/, /نسبة مئوية|بالمئة|بالمائة/],
      rule: ['Percent means "out of 100": 25% of 80 = 25 ÷ 100 × 80 = 20.', 'النسبة المئوية تعني "من 100": 25% من 80 = 25 ÷ 100 × 80 = 20.'],
      gen(lvl, lang) {
        const p = pick([10, 20, 25, 50, 75, 5, 15, 30]), n = pick([20, 40, 60, 80, 100, 120, 200, 240, 400]), ans = (p * n) / 100;
        if (Math.random() < 0.6) return { kind: 'mcq', q: L(lang, `${p}% of ${n} = ?`, `${p}% من ${n} = ؟`), ...numOptions(ans, [p + n / 10, n - ans, ans * 10]), hint: L(lang, `Find 1% (${n} ÷ 100), then multiply by ${p}.`, `أوجد 1% (${n} ÷ 100) ثم اضرب في ${p}.`), explain: `${p} ÷ 100 × ${n} = ${fmt(ans)}` };
        const d = pick([2, 4, 5, 10, 20, 25]), k = R(1, d - 1), a = (k / d) * 100;
        return { kind: 'input', q: L(lang, `Write ${k}/${d} as a percentage (just the number)`, `اكتب ${k}/${d} كنسبة مئوية (العدد فقط)`), answer: a, hint: L(lang, 'Make the denominator 100.', 'اجعل المقام 100.'), explain: `${k}/${d} = ${fmt(a)}/100 = ${fmt(a)}%` };
      },
    },
    placevalue: {
      en: 'Place value & rounding', ar: 'القيمة المنزلية والتقريب',
      kw: [/\bplace value\b/i, /\bdigits?\b/i, /\bround(ing)?\b/i, /\bnearest\b/i, /\bthousands?\b/i, /منزلة|القيمة المنزلية|تقريب|آلاف|مئات/],
      rule: ['Each place is worth 10 times the place to its right. To round, look at the next digit: 5 or more rounds up.', 'كل منزلة تساوي 10 أضعاف المنزلة التي على يمينها. للتقريب انظر إلى الرقم التالي: 5 فأكثر نقرّب للأعلى.'],
      gen(lvl, lang) {
        const n = R(1000, [9999, 99999, 999999, 999999][lvl - 1]);
        if (Math.random() < 0.5) { const p = pick([10, 100, 1000]), ans = Math.round(n / p) * p;
          return { kind: 'mcq', q: L(lang, `Round ${n} to the nearest ${p}`, `قرّب ${n} إلى أقرب ${p}`), ...numOptions(ans, [Math.floor(n / p) * p === ans ? ans + p : ans - p, n - (n % 10)]), hint: L(lang, 'Look at the digit to the right of the place you round to.', 'انظر إلى الرقم الذي على يمين المنزلة المطلوبة.'), explain: `${n} → ${ans}` }; }
        const s = String(n), i = R(0, s.length - 2), dig = +s[i]; if (!dig) return this.gen(lvl, lang); const val = dig * 10 ** (s.length - 1 - i);
        return { kind: 'mcq', q: L(lang, `What is the value of the digit ${dig} in ${n}?`, `ما قيمة الرقم ${dig} في العدد ${n}؟`), ...numOptions(val, [dig, val * 10, val / 10]), hint: L(lang, 'Count the places from the right: ones, tens, hundreds…', 'عدّ المنازل من اليمين: آحاد، عشرات، مئات…'), explain: `${dig} × ${10 ** (s.length - 1 - i)} = ${val}` };
      },
    },
    geometry: {
      en: 'Area & perimeter', ar: 'المساحة والمحيط',
      kw: [/\barea\b/i, /\bperimeter\b/i, /\brectangle\b/i, /\bsquare units?\b/i, /\btriangle\b/i, /مساحة|محيط|مستطيل|مربع|مثلث/],
      rule: ['Rectangle: area = length × width, perimeter = 2 × (length + width). Triangle area = ½ × base × height.', 'المستطيل: المساحة = الطول × العرض، والمحيط = 2 × (الطول + العرض). مساحة المثلث = ½ × القاعدة × الارتفاع.'],
      gen(lvl, lang) {
        const l = R(3, 12 + lvl * 3), w = R(2, l);
        const t = lvl >= 3 ? R(0, 2) : R(0, 1);
        if (t === 0) return { kind: 'mcq', q: L(lang, `A rectangle is ${l} cm long and ${w} cm wide. What is its area (cm²)?`, `مستطيل طوله ${l} سم وعرضه ${w} سم. ما مساحته (سم²)؟`), ...numOptions(l * w, [2 * (l + w), l + w]), hint: L(lang, 'Area = length × width.', 'المساحة = الطول × العرض.'), explain: `${l} × ${w} = ${l * w} cm²` };
        if (t === 1) return { kind: 'input', q: L(lang, `A rectangle is ${l} cm by ${w} cm. What is its perimeter (cm)?`, `مستطيل أبعاده ${l} سم و${w} سم. ما محيطه (سم)؟`), answer: 2 * (l + w), hint: L(lang, 'Add all four sides: 2 × (length + width).', 'اجمع الأضلاع الأربعة: 2 × (الطول + العرض).'), explain: `2 × (${l} + ${w}) = ${2 * (l + w)} cm` };
        const b = R(2, 10) * 2, h = R(3, 15);
        return { kind: 'mcq', q: L(lang, `Triangle: base ${b} cm, height ${h} cm. Area (cm²)?`, `مثلث قاعدته ${b} سم وارتفاعه ${h} سم. مساحته (سم²)؟`), ...numOptions((b * h) / 2, [b * h, b + h]), hint: L(lang, 'Area = ½ × base × height.', 'المساحة = ½ × القاعدة × الارتفاع.'), explain: `½ × ${b} × ${h} = ${(b * h) / 2} cm²` };
      },
    },
    angles: {
      en: 'Angles', ar: 'الزوايا',
      kw: [/\bangles?\b/i, /\bdegrees?\b/i, /°/, /\bright angle\b/i, /\bacute\b|\bobtuse\b/i, /زاوية|زوايا|درجة|قائمة|حادة|منفرجة/],
      rule: ['Angles on a straight line add to 180°, in a triangle to 180°, around a point to 360°.', 'مجموع الزوايا على مستقيم 180°، وفي المثلث 180°، وحول نقطة 360°.'],
      gen(lvl, lang) {
        const t = R(0, 2);
        if (t === 0) { const a = R(20, 80), b = R(20, 160 - a - 10), ans = 180 - a - b;
          return { kind: 'input', q: L(lang, `Two angles of a triangle are ${a}° and ${b}°. Find the third angle (°).`, `زاويتان في مثلث قياسهما ${a}° و${b}°. أوجد الزاوية الثالثة (°).`), answer: ans, hint: L(lang, 'Angles in a triangle add up to 180°.', 'مجموع زوايا المثلث 180°.'), explain: `180 − ${a} − ${b} = ${ans}°` }; }
        if (t === 1) { const a = R(15, 165);
          return { kind: 'mcq', q: L(lang, `Angles on a straight line: one is ${a}°. The other is?`, `زاويتان على مستقيم، إحداهما ${a}°. ما الأخرى؟`), ...numOptions(180 - a, [360 - a, 90 - a > 0 ? 90 - a : a + 10]), hint: L(lang, 'They add up to 180°.', 'مجموعهما 180°.'), explain: `180 − ${a} = ${180 - a}°` }; }
        const a = R(5, 175); const type = a < 90 ? 'acute' : a === 90 ? 'right' : 'obtuse';
        const names = { acute: L(lang, 'Acute', 'حادة'), right: L(lang, 'Right', 'قائمة'), obtuse: L(lang, 'Obtuse', 'منفرجة') };
        const opts = shuffle(Object.values(names));
        return { kind: 'mcq', q: L(lang, `An angle of ${a}° is…`, `زاوية قياسها ${a}° هي…`), options: opts, answer: opts.indexOf(names[type]), hint: L(lang, 'Acute < 90°, right = 90°, obtuse between 90° and 180°.', 'الحادة أقل من 90°، والقائمة 90°، والمنفرجة بين 90° و180°.'), explain: `${a}° → ${names[type]}` };
      },
    },
    factors: {
      en: 'Factors, multiples & primes', ar: 'العوامل والمضاعفات والأعداد الأولية',
      kw: [/\bfactors?\b/i, /\bmultiples?\b/i, /\bprime\b/i, /\bLCM\b|\bHCF\b|\bGCF\b|\bGCD\b/i, /عامل|عوامل|مضاعف|أولي|القاسم المشترك|المضاعف المشترك/],
      rule: ['A prime has exactly two factors: 1 and itself. LCM = smallest common multiple; GCF = greatest common factor.', 'العدد الأولي له عاملان فقط: 1 ونفسه. المضاعف المشترك الأصغر وأكبر عامل مشترك.'],
      gen(lvl, lang) {
        const t = R(0, 2);
        if (t === 0) { const n = R(2, 60);
          return { kind: 'tf', q: L(lang, `${n} is a prime number`, `${n} عدد أولي`), answer: isPrime(n), hint: L(lang, 'Try dividing by 2, 3, 5 and 7.', 'جرّب القسمة على 2 و3 و5 و7.'), explain: isPrime(n) ? L(lang, `${n} has only the factors 1 and ${n}.`, `للعدد ${n} عاملان فقط: 1 و${n}.`) : L(lang, `${n} can be divided by ${[2, 3, 5, 7].find((p) => n % p === 0 && n !== p) || 1}.`, `${n} يقبل القسمة على ${[2, 3, 5, 7].find((p) => n % p === 0 && n !== p) || 1}.`) }; }
        const a = R(2, 12) * R(1, 3), b = R(2, 12) * R(1, 3);
        if (t === 1) return { kind: 'input', q: L(lang, `Greatest common factor of ${a} and ${b}?`, `أكبر عامل مشترك للعددين ${a} و${b}؟`), answer: gcd(a, b), hint: L(lang, 'List the factors of both numbers and find the biggest one they share.', 'اكتب عوامل العددين وابحث عن أكبر عامل مشترك.'), explain: `GCF(${a}, ${b}) = ${gcd(a, b)}` };
        return { kind: 'mcq', q: L(lang, `Least common multiple of ${a} and ${b}?`, `المضاعف المشترك الأصغر للعددين ${a} و${b}؟`), ...numOptions(lcm(a, b), [a * b, gcd(a, b)]), hint: L(lang, 'Count up in multiples of the bigger number until the smaller one divides it.', 'عدّ بمضاعفات العدد الأكبر حتى يقبل القسمة على الأصغر.'), explain: `LCM(${a}, ${b}) = ${lcm(a, b)}` };
      },
    },
    integers: {
      en: 'Negative numbers', ar: 'الأعداد السالبة',
      kw: [/\bnegative\b/i, /\bintegers?\b/i, /\bnumber line\b/i, /سالب|صحيحة|خط الأعداد/],
      rule: ['Adding a negative is like subtracting. Two negatives multiplied give a positive.', 'جمع عدد سالب يشبه الطرح. حاصل ضرب عددين سالبين موجب.'],
      gen(lvl, lang) {
        const a = R(-15, 15), b = R(-15, 15); if (Math.random() < 0.5) { const ans = a + b;
          return { kind: 'mcq', q: `(${a}) + (${b}) = ?`, ...numOptions(ans, [a - b, -ans]), hint: L(lang, 'Use a number line: move right for positive, left for negative.', 'استخدم خط الأعداد: يميناً للموجب ويساراً للسالب.'), explain: `(${a}) + (${b}) = ${ans}` }; }
        return { kind: 'tf', q: `${a} > ${b}`, answer: a > b, hint: L(lang, 'Numbers further right on the number line are bigger.', 'العدد الأبعد إلى اليمين على خط الأعداد هو الأكبر.'), explain: `${a} ${a > b ? '>' : a < b ? '<' : '='} ${b}` };
      },
    },
    equations: {
      en: 'Equations', ar: 'المعادلات',
      kw: [/\bequations?\b/i, /\bsolve\b/i, /\bunknown\b/i, /\b[xyn]\s*[+\-=]/i, /\d\s*[xyn]\b/, /معادلة|حل|مجهول|المتغير/],
      rule: ['Do the same thing to both sides: undo + or − first, then × or ÷.', 'نفّذ العملية نفسها على الطرفين: تخلّص من الجمع أو الطرح أولاً ثم من الضرب أو القسمة.'],
      gen(lvl, lang) {
        const x = R(-5, 12), a = lvl >= 3 ? R(2, 9) : 1, b = R(1, 20), c = a * x + b;
        const q = `${a === 1 ? '' : a}x + ${b} = ${c}`;
        if (Math.random() < 0.5) return { kind: 'input', q: L(lang, `Solve: ${q}. x = ?`, `حُلّ: ${q}. x = ؟`), answer: x, hint: L(lang, `Subtract ${b} from both sides${a > 1 ? `, then divide by ${a}` : ''}.`, `اطرح ${b} من الطرفين${a > 1 ? ` ثم اقسم على ${a}` : ''}.`), explain: `${a === 1 ? '' : a}x = ${c - b}${a > 1 ? ` → x = ${x}` : ''}` };
        return { kind: 'mcq', q: L(lang, `Solve: ${q}`, `حُلّ: ${q}`), ...txtOptions(`x = ${x}`, [`x = ${x + 1}`, `x = ${c + b}`, `x = ${-x || x + 2}`]), hint: L(lang, `Subtract ${b} from both sides first.`, `اطرح ${b} من الطرفين أولاً.`), explain: `${a === 1 ? '' : a}x = ${c - b} → x = ${x}` };
      },
    },
    sequences: {
      en: 'Sequences', ar: 'المتتاليات',
      kw: [/\bsequences?\b/i, /\bpattern\b/i, /\bnext term\b/i, /\bcommon (difference|ratio)\b/i, /متتالية|نمط|الحد التالي|أساس/],
      rule: ['Arithmetic: add the same difference each time. Geometric: multiply by the same ratio.', 'الحسابية: نضيف الفرق نفسه كل مرة. الهندسية: نضرب في النسبة نفسها.'],
      gen(lvl, lang) {
        if (lvl >= 3 && Math.random() < 0.4) { const a = R(1, 5), r = R(2, 3), s = [a, a * r, a * r * r, a * r ** 3];
          return { kind: 'mcq', q: L(lang, `Next term: ${s.join(', ')}, …`, `الحد التالي: ${s.join('، ')}، …`), ...numOptions(a * r ** 4, [s[3] + (s[3] - s[2]), s[3] * 2]), hint: L(lang, `Each term is multiplied by ${r}.`, `كل حد مضروب في ${r}.`), explain: `${s[3]} × ${r} = ${a * r ** 4}` }; }
        const a = R(1, 30), d = R(2, 12) * (Math.random() < 0.2 ? -1 : 1), s = [a, a + d, a + 2 * d, a + 3 * d];
        return { kind: 'input', q: L(lang, `Next term: ${s.join(', ')}, …`, `الحد التالي: ${s.join('، ')}، …`), answer: a + 4 * d, hint: L(lang, 'Find the difference between two neighbouring terms.', 'أوجد الفرق بين حدّين متتاليين.'), explain: L(lang, `The difference is ${d}: ${s[3]} + ${d} = ${a + 4 * d}`, `الفرق ${d}: ${s[3]} + ${d} = ${a + 4 * d}`) };
      },
    },
    exponents: {
      en: 'Powers & roots', ar: 'القوى والجذور',
      kw: [/\bpowers?\b/i, /\bexponents?\b/i, /\bsquared?\b/i, /\bcubed?\b/i, /\bsquare root\b/i, /√|²|³|\^/, /أس|قوة|جذر|مربع|مكعب/],
      rule: ['aⁿ means a multiplied by itself n times. √a is the number that squared gives a. aᵐ × aⁿ = aᵐ⁺ⁿ.', 'aⁿ تعني ضرب a في نفسه n مرة. √a هو العدد الذي مربعه a. aᵐ × aⁿ = aᵐ⁺ⁿ.'],
      gen(lvl, lang) {
        const t = R(0, 2);
        if (t === 0) { const a = R(2, 15);
          return { kind: 'mcq', q: `${a}² = ?`, ...numOptions(a * a, [a * 2, a * a + a]), hint: L(lang, `${a}² = ${a} × ${a}`, `${a}² = ${a} × ${a}`), explain: `${a} × ${a} = ${a * a}` }; }
        if (t === 1) { const a = R(2, 15);
          return { kind: 'input', q: `√${a * a} = ?`, answer: a, hint: L(lang, `Which number times itself is ${a * a}?`, `ما العدد الذي إذا ضُرب في نفسه أعطى ${a * a}؟`), explain: `${a} × ${a} = ${a * a}` }; }
        const m = R(2, 6), n = R(2, 6);
        return { kind: 'mcq', q: `x${sup(m)} × x${sup(n)} = ?`, ...txtOptions(`x${sup(m + n)}`, [`x${sup(m * n)}`, `2x${sup(m + n)}`, `x${sup(Math.abs(m - n) || 1)}`]), hint: L(lang, 'Same base: add the powers.', 'الأساس نفسه: اجمع الأسس.'), explain: `x${sup(m)} × x${sup(n)} = x${sup(m + n)}` };
      },
    },
    ratio: {
      en: 'Ratio', ar: 'النسبة والتناسب',
      kw: [/\bratios?\b/i, /\bproportion/i, /\b\d+\s*:\s*\d+\b/, /نسبة|تناسب/],
      rule: ['Simplify a ratio like a fraction. To share in a ratio, add the parts, find one part, then multiply.', 'بسّط النسبة كما تبسّط الكسر. للتقسيم بنسبة: اجمع الأجزاء ثم أوجد قيمة الجزء الواحد ثم اضرب.'],
      gen(lvl, lang) {
        if (Math.random() < 0.5) { const k = R(2, 8), a = R(1, 7), b = R(1, 7), g = gcd(a, b);
          return { kind: 'mcq', q: L(lang, `Simplify the ratio ${a * k} : ${b * k}`, `بسّط النسبة ${a * k} : ${b * k}`), ...txtOptions(`${a / g} : ${b / g}`, [`${b / g} : ${a / g}`, `${a * k / 2} : ${b * k}`, `${a + 1} : ${b}`]), hint: L(lang, 'Divide both parts by their greatest common factor.', 'اقسم الجزأين على أكبر عامل مشترك.'), explain: `÷ ${g * k}: ${a / g} : ${b / g}` }; }
        const a = R(1, 5), b = R(1, 5), unit = R(2, 12), total = (a + b) * unit;
        return { kind: 'input', q: L(lang, `Share ${total} in the ratio ${a} : ${b}. How much is the first share?`, `قسّم ${total} بنسبة ${a} : ${b}. كم الجزء الأول؟`), answer: a * unit, hint: L(lang, `There are ${a + b} parts; one part is ${total} ÷ ${a + b}.`, `عدد الأجزاء ${a + b}؛ الجزء الواحد ${total} ÷ ${a + b}.`), explain: `${total} ÷ ${a + b} = ${unit}, × ${a} = ${a * unit}` };
      },
    },
  };
  function sup(n) { return String(n).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d] ?? d).join(''); }
  function txtOptions(ans, wrong) {
    const set = new Set([ans]); for (const w of wrong) if (set.size < 4) set.add(w);
    const o = shuffle([...set]); return { options: o, answer: o.indexOf(ans) };
  }
  const DEFAULTS = { 4: ['addition', 'multiplication', 'placevalue', 'fractions'], 5: ['fractions', 'decimals', 'multiplication', 'geometry'], 6: ['percent', 'ratio', 'factors', 'integers'], 8: ['equations', 'sequences', 'exponents', 'integers'] };
  const levelOf = (g) => (g <= 4 ? 1 : g === 5 ? 2 : g <= 7 ? 3 : 4);

  /* ---------- text analysis ---------- */
  const VOCAB_EN = ['numerator', 'denominator', 'fraction', 'decimal', 'percent', 'ratio', 'factor', 'multiple', 'prime', 'product', 'sum', 'difference', 'quotient', 'remainder', 'area', 'perimeter', 'angle', 'triangle', 'rectangle', 'square', 'equation', 'variable', 'sequence', 'term', 'exponent', 'power', 'integer', 'digit', 'place value', 'average', 'mean', 'median', 'radius', 'diameter', 'parallel', 'perpendicular', 'vertex', 'symmetry'];
  const VOCAB_AR = ['البسط', 'المقام', 'الكسر', 'العشري', 'النسبة', 'العامل', 'المضاعف', 'الأولي', 'المجموع', 'الفرق', 'المساحة', 'المحيط', 'الزاوية', 'المثلث', 'المستطيل', 'المربع', 'المعادلة', 'المتغير', 'المتتالية', 'الحد', 'الأس', 'القوة', 'الجذر', 'المنزلة', 'المتوسط', 'الوسيط', 'نصف القطر', 'القطر', 'التماثل'];

  function normalise(text) {
    return String(text || '')
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[−–—]/g, '-').replace(/×/g, '*').replace(/٫/g, '.').replace(/[ \t]+/g, ' ');
  }
  const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => (b ? a / b : NaN) };
  const STOP = /^(examples?|exercises?|notes?|questions?|answers?|solutions?|lesson|unit|page|homework|activity|task|remember|key words?|مثال|أمثلة|تمرين|تمارين|ملاحظة|سؤال|الحل|الدرس|الوحدة|واجب|نشاط|تذكر)$/i;
  const SHOW = { '+': '+', '-': '−', '*': '×', '/': '÷' };

  function analyse(rawText, opts = {}) {
    const text = normalise(rawText);
    const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length;
    const latin = (text.match(/[A-Za-z]/g) || []).length;
    const lang = opts.lang || (arabic > latin ? 'ar' : 'en');
    const topics = {};
    for (const [k, t] of Object.entries(TOPICS)) { let s = 0; for (const re of t.kw) { const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); s += (text.match(g) || []).length; } if (s) topics[k] = s; }
    const facts = [], blanks = [], seen = new Set();
    const eq = /(-?\d+(?:\.\d+)?)\s*([+\-*/x÷])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?|\?|_+|…|\.{3})?/gi;
    let m;
    while ((m = eq.exec(text))) {
      const a = +m[1], op = m[2].toLowerCase() === 'x' ? '*' : m[2] === '÷' ? '/' : m[2], b = +m[3], res = OPS[op](a, b);
      if (!Number.isFinite(res) || Math.abs(a) > 1e6 || Math.abs(b) > 1e6) continue;
      const key = a + op + b; if (seen.has(key)) continue; seen.add(key);
      if (m[4] && /^-?\d/.test(m[4])) { if (Math.abs(+m[4] - res) < 1e-9) facts.push({ a, op, b, res }); }
      else blanks.push({ a, op, b, res });
    }
    const fractions = [...text.matchAll(/(?<![\d.])(\d{1,2})\/(\d{1,2})(?![\d.])/g)].map((x) => [+x[1], +x[2]]).filter(([n, d]) => d > 1 && n > 0 && n < 100).slice(0, 6);
    const defs = [];
    for (const line of text.split(/\n|(?<=[.!؟?])\s+/)) {
      const l = line.trim(); if (l.length < 10 || l.length > 200) continue;
      const d = l.match(/^([A-Za-z][A-Za-z \-]{1,38}?)\s*(?:\bis\b|\bare\b|\bmeans\b|:|-)\s+(.{6,160})$/i) || l.match(/^([\u0600-\u06FF][\u0600-\u06FF ]{1,38}?)\s*(?:هو|هي|يعني|تعني|:|-)\s+(.{6,160})$/);
      if (d && !/\d/.test(d[1]) && !STOP.test(d[1].trim()) && !/^(there|this|that|these|those|it|they|we|you|he|she|here|which|what|when|where|how|why|each|every|some|all|one|first|then|next|so)\b/i.test(d[1].trim()) && (d[2].match(/\d/g) || []).length < d[2].length * 0.25 && d[1].split(' ').length <= 4) defs.push({ term: d[1].trim().replace(/^(the|a|an)\s+/i, ''), def: d[2].trim().replace(/[.。]+$/, '') });
    }
    const vocab = lang === 'ar' ? VOCAB_AR : VOCAB_EN;
    const sentences = text.split(/(?<=[.!?؟])\s+|\n/).map((s) => s.trim()).filter((s) => s.length > 25 && s.length < 180);
    const cloze = [];
    for (const s of sentences) { const w = vocab.find((v) => new RegExp(lang === 'ar' ? v : `\\b${v}s?\\b`, 'i').test(s)); if (w) cloze.push({ s, w }); if (cloze.length >= 6) break; }
    return { lang, topics, facts: facts.slice(0, 20), blanks: blanks.slice(0, 20), fractions, defs: dedupe(defs, (d) => d.term.toLowerCase()).slice(0, 12), cloze, chars: text.length, text: text.slice(0, 60000) };
  }
  const dedupe = (a, k) => { const s = new Set(); return a.filter((x) => (s.has(k(x)) ? false : s.add(k(x)))); };

  /* ---------- activity builders from the lesson text ---------- */
  function fromEquation(f, lang, kind) {
    const q = `${fmt(f.a)} ${SHOW[f.op]} ${fmt(f.b)} = ?`;
    const near = f.op === '*' ? [f.a + f.b, f.res + f.a] : f.op === '+' ? [f.a - f.b, f.res + 10] : f.op === '-' ? [f.a + f.b, f.b - f.a] : [f.a * f.b, f.res + 1];
    const base = { topic: { '+': 'addition', '-': 'subtraction', '*': 'multiplication', '/': 'division' }[f.op], src: 'text', seed: { op: f.op, a: f.a, b: f.b }, explain: `${fmt(f.a)} ${SHOW[f.op]} ${fmt(f.b)} = ${fmt(f.res)}`, hint: L(lang, 'This one is from your lesson. Work it out step by step.', 'هذا السؤال من درسك. حلّه خطوة بخطوة.') };
    if (kind === 'tf') { const wrong = Math.random() < 0.5; const shown = wrong ? round(f.res + pick([-2, -1, 1, 2, 10]), 3) : f.res;
      return { ...base, kind: 'tf', q: `${fmt(f.a)} ${SHOW[f.op]} ${fmt(f.b)} = ${fmt(shown)}`, answer: !wrong }; }
    if (kind === 'mcq') return { ...base, kind: 'mcq', q, ...numOptions(f.res, near) };
    return { ...base, kind: 'input', q, answer: f.res };
  }
  function similarEquation(seed) {
    const j = (n) => Math.max(1, Math.round(n + R(-Math.max(2, n * 0.2), Math.max(2, n * 0.2))));
    let a = j(seed.a), b = j(seed.b);
    if (seed.op === '-' && b > a) [a, b] = [b, a];
    if (seed.op === '/') { b = Math.max(2, b); a = b * Math.max(2, Math.round(seed.a / Math.max(1, seed.b)) + R(-2, 2)); }
    return { a, op: seed.op, b, res: OPS[seed.op](a, b) };
  }

  /* ---------- generate a full activity set ---------- */
  function finalize(a, lang) { return { id: uid(), lang, pts: 10, ...a }; }
  function generate(an, opts = {}) {
    const lang = opts.lang || an.lang || 'en', lvl = levelOf(opts.grade), want = opts.count || 10, out = [];
    const kinds = ['mcq', 'input', 'tf'];
    an.facts.slice(0, 4).forEach((f, i) => out.push(finalize(fromEquation(f, lang, kinds[i % 3]), lang)));
    an.blanks.slice(0, 3).forEach((f) => out.push(finalize(fromEquation(f, lang, 'input'), lang)));
    an.fractions.slice(0, 2).forEach(([n, d]) => { const g = gcd(n, d); if (g > 1) out.push(finalize({ kind: 'mcq', topic: 'fractions', src: 'text', q: L(lang, `Simplify ${n}/${d}`, `بسّط الكسر ${n}/${d}`), ...txtOptions(`${n / g}/${d / g}`, [`${n}/${d / g}`, `${n / g + 1}/${d / g}`, `${n - 1}/${d}`]), hint: L(lang, `Divide both by ${g}.`, `اقسم البسط والمقام على ${g}.`), explain: `${n}/${d} = ${n / g}/${d / g}` }, lang)); });
    if (an.defs.length >= 3) { const ds = an.defs.slice(0, 5); out.push(finalize({ kind: 'match', topic: 'vocabulary', src: 'text', q: L(lang, 'Match each word with its meaning', 'صِل كل كلمة بمعناها'), pairs: ds.map((d) => [d.term, d.def.length > 70 ? d.def.slice(0, 68) + '…' : d.def]), hint: L(lang, 'Start with the words you are sure about.', 'ابدأ بالكلمات التي تعرفها جيداً.'), explain: ds.map((d) => `${d.term}: ${d.def}`).join(' · ') }, lang)); }
    else an.defs.slice(0, 2).forEach((d) => { const others = an.defs.filter((x) => x !== d).map((x) => x.term); const vocab = lang === 'ar' ? VOCAB_AR : VOCAB_EN;
      out.push(finalize({ kind: 'mcq', topic: 'vocabulary', src: 'text', q: L(lang, `Which word means: “${d.def}”?`, `أي كلمة تعني: «${d.def}»؟`), ...txtOptions(d.term, shuffle([...others, ...vocab.filter((v) => v.toLowerCase() !== d.term.toLowerCase())]).slice(0, 3)), hint: L(lang, 'Re-read the definitions in your lesson.', 'أعد قراءة التعريفات في درسك.'), explain: `${d.term}: ${d.def}` }, lang)); });
    an.cloze.slice(0, 2).forEach(({ s, w }) => { const vocab = lang === 'ar' ? VOCAB_AR : VOCAB_EN; const re = new RegExp(lang === 'ar' ? w : `\\b${w}(s?)\\b`, 'i');
      out.push(finalize({ kind: 'mcq', topic: 'vocabulary', src: 'text', q: s.replace(re, '_____'), ...txtOptions(w, shuffle(vocab.filter((v) => v !== w)).slice(0, 3)), hint: L(lang, 'Which maths word fits the sentence?', 'أي مصطلح رياضي يناسب الجملة؟'), explain: s }, lang)); });
    // fill up with generated practice for the detected topics (most mentioned first)
    let topics = Object.entries(an.topics).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!topics.length) topics = (DEFAULTS[opts.grade] || DEFAULTS[[4, 5, 6, 8][levelOf(opts.grade) - 1]]) || DEFAULTS[6];
    let i = 0, guard = 0;
    while (out.length < want && guard++ < 60) { const k = topics[i++ % topics.length]; const g = TOPICS[k].gen(lvl, lang); out.push(finalize({ ...g, topic: k, src: 'topic' }, lang)); }
    return shuffleKeepVariety(out.slice(0, Math.max(want, out.length > want + 4 ? want + 4 : out.length)));
  }
  function shuffleKeepVariety(a) { const s = shuffle(a); for (let i = 1; i < s.length; i++) if (s[i].kind === s[i - 1].kind) { const j = s.findIndex((x, k) => k > i && x.kind !== s[i - 1].kind); if (j > 0) [s[i], s[j]] = [s[j], s[i]]; } return s; }


  /* ======================================================================
   * Document-only activities: every question is built from the text of the
   * uploaded PDF / photos / notes (no invented numbers, no AI).
   * types: mcq (quiz), tf (true or false), input (type the answer),
   *        match (matching pairs), drag (drag the word into the gap),
   *        order (drag the cards into the right order)
   * ==================================================================== */
  const TYPES = ['mcq', 'tf', 'input', 'match', 'drag', 'order'];
  const STOP_EN = new Set('about above after again against also among another answer because been before being below between both cannot could does doing down during each every example examples exercise first from have having here into itself just lesson more most much must only other ours over same should some such than that their them then there these they this those through under until very were what when where which while will with would your yours page question questions write find work show using use used make makes made number numbers given following below above'.split(' '));
  const STOP_AR = new Set('التي الذي الذين هذه هذا ذلك تلك على إلى عن في من مع كان كانت يكون تكون لكن أو ثم حتى إذا عند بعد قبل كل بين أي هو هي هم نحن أنت أنا ليس لقد قد التمرين السؤال الدرس اكتب أوجد احسب'.split(' '));
  const pretty = (x) => String(x).replace(/(\d)\s*\*\s*(\d)/g, '$1 × $2').replace(/(\d)\s*\/\s*(?=\d)/g, '$1/').replace(/\s+/g, ' ').trim();
  const uniqBy = (a, k) => { const seen = new Set(); return a.filter((x) => { const v = k(x); if (seen.has(v)) return false; seen.add(v); return true; }); };
  const escRe = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = (w, lang) => new RegExp(lang === 'ar' ? escRe(w) : `\\b${escRe(w)}\\b`, 'i');

  function pools(an) {
    const lang = an.lang, text = String(an.text || '');
    const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const sents = uniqBy(text.split(/(?<=[.!?؟])\s+|\n+/).map((x) => x.trim().replace(/^[-•*▪●◦·]+\s*/, '').replace(/^\(?\d{1,2}[.)]\s+/, ''))
      .filter((x) => x.length >= 18 && x.length <= 200 && (x.match(/[A-Za-z\u0600-\u06FF]/g) || []).length > x.length * 0.45), (x) => x.toLowerCase());
    // key words: maths words the document uses, the terms it defines, then its most frequent long words
    const vocab = (lang === 'ar' ? VOCAB_AR : VOCAB_EN).filter((v) => wordRe(v, lang).test(text));
    const freq = {};
    for (const w of text.match(/[A-Za-z\u0600-\u06FF]{4,}/g) || []) { const k = lang === 'ar' ? w : w.toLowerCase(); if ((lang === 'ar' ? STOP_AR : STOP_EN).has(k) || k.length < (lang === 'ar' ? 4 : 5)) continue; freq[k] = (freq[k] || 0) + 1; }
    const frequent = Object.entries(freq).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 30);
    const keywords = uniqBy([...vocab, ...an.defs.map((d) => d.term), ...frequent], (x) => x.toLowerCase()).slice(0, 40);
    // numbers that appear in sentences (for gaps and true/false)
    const numSents = sents.filter((x) => /(?<![\d.\/])\d+(?:\.\d+)?(?![\d.\/])/.test(x) && !/[=+*]/.test(x));
    const kwSents = sents.filter((x) => keywords.some((k) => wordRe(k, lang).test(x)));
    // ordered steps: three or more consecutive numbered lines (1. … 2. … 3. …) or "Step 1 …"
    const steps = [];
    let run = [];
    for (const l of lines) {
      const m = l.match(/^(?:step\s*|الخطوة\s*)?(\d{1,2})\s*[.):-]\s+(.{4,120})$/i);
      if (m && (!run.length || +m[1] === run[run.length - 1].n + 1)) run.push({ n: +m[1], t: m[2].trim() });
      else { if (run.length >= 3) steps.push(run.map((r) => r.t)); run = m && +m[1] === 1 ? [{ n: 1, t: m[2].trim() }] : []; }
    }
    if (run.length >= 3) steps.push(run.map((r) => r.t));
    const eqs = uniqBy([...an.facts, ...an.blanks], (f) => f.a + f.op + f.b);
    const nums = uniqBy((text.match(/(?<![\d.\/])-?\d+(?:\.\d+)?(?![\d.\/])/g) || []).map(Number).filter((n) => Number.isFinite(n) && Math.abs(n) < 1e7), (n) => n);
    return { lang, sents, keywords, numSents, kwSents, steps, eqs, nums };
  }
  const eqText = (f) => `${fmt(f.a)} ${SHOW[f.op]} ${fmt(f.b)}`;
  const fromDocHint = (lang) => L(lang, 'Look back at this part of your lesson.', 'ارجع إلى هذا الجزء من درسك.');
  // pick a gap in a sentence: a key word, or a number
  function gapIn(s, P, lang, want) {
    if (want !== 'num') { const k = P.keywords.find((k) => wordRe(k, lang).test(s)); if (k) { const m = s.match(wordRe(k, lang)); return { q: s.replace(wordRe(k, lang), '_____'), ans: m ? m[0] : k, type: 'word' }; } }
    if (want !== 'word') { const m = s.match(/(?<![\d.\/])\d+(?:\.\d+)?(?![\d.\/])/); if (m) return { q: s.slice(0, m.index) + '_____' + s.slice(m.index + m[0].length), ans: m[0], type: 'num' }; }
    return null;
  }
  const stem = (w) => String(w).toLowerCase().replace(/^ال/, '').replace(/(ies|es|s|ات|ين|ون)$/, '');
  const wordChoices = (ans, P, n = 3, sent = '') => { const st = stem(ans), out = []; for (const k of shuffle(P.keywords)) { const ks = stem(k); if ((sent && wordRe(k, P.lang).test(sent)) || ks === st || ks.startsWith(st) || st.startsWith(ks) || out.some((o) => stem(o) === ks)) continue; out.push(k); if (out.length >= n) break; } return out; };
  const numChoices = (ans) => { const a = +ans, o = numOptions(a, [a + (a >= 10 ? 10 : 1), a * 2, Math.max(0, a - (a >= 10 ? 10 : 1))]); return o.options.filter((x) => x !== fmt(a)).slice(0, 3); };

  const BUILD = {
    mcq(P, an, lang) {
      const out = [];
      P.eqs.forEach((f) => out.push({ ...fromEquation(f, lang, 'mcq'), hint: fromDocHint(lang) }));
      an.defs.forEach((d) => { const wrong = wordChoices(d.term, P); if (wrong.length >= 2) out.push({ kind: 'mcq', topic: 'vocabulary', q: L(lang, `Which word means: “${d.def}”?`, `أي كلمة تعني: «${d.def}»؟`), ...txtOptions(d.term, wrong), hint: fromDocHint(lang), explain: `${d.term}: ${d.def}` }); });
      P.kwSents.forEach((x) => { const g = gapIn(x, P, lang, 'word'); if (!g) return; const wrong = wordChoices(g.ans, P, 3, x); if (wrong.length >= 2) out.push({ kind: 'mcq', topic: 'vocabulary', q: pretty(g.q), ...txtOptions(g.ans, wrong), hint: L(lang, 'Which word from the lesson completes the sentence?', 'أي كلمة من الدرس تكمل الجملة؟'), explain: pretty(x) }); });
      P.numSents.forEach((x) => { const g = gapIn(x, P, lang, 'num'); if (g) out.push({ kind: 'mcq', topic: 'numbers', q: pretty(g.q), options: null, ...numOptions(+g.ans, [+g.ans * 10, +g.ans + 1]), hint: fromDocHint(lang), explain: pretty(x) }); });
      an.fractions.forEach(([n, d]) => { const g = gcd(n, d); if (g > 1) out.push({ kind: 'mcq', topic: 'fractions', q: L(lang, `Simplify ${n}/${d}`, `بسّط الكسر ${n}/${d}`), ...txtOptions(`${n / g}/${d / g}`, [`${n}/${d / g}`, `${n / g + 1}/${d / g}`, `${n - 1}/${d}`]), hint: L(lang, `Divide both by ${g}.`, `اقسم البسط والمقام على ${g}.`), explain: `${n}/${d} = ${n / g}/${d / g}` }); });
      return out;
    },
    tf(P, an, lang) {
      const out = [];
      P.eqs.forEach((f) => out.push({ ...fromEquation(f, lang, 'tf'), hint: fromDocHint(lang) }));
      const pool = uniqBy([...P.numSents, ...P.kwSents], (x) => x);
      pool.forEach((x, i) => {
        const want = i % 2 === 0;
        if (want) return out.push({ kind: 'tf', topic: 'lesson', q: pretty(x), answer: true, hint: fromDocHint(lang), explain: L(lang, 'This sentence is exactly as in your lesson.', 'هذه الجملة كما وردت في درسك.') });
        const m = x.match(/(?<![\d.\/])\d+(?:\.\d+)?(?![\d.\/])/);
        if (m) { const n = +m[0], alt = fmt(n >= 10 ? n + pick([10, -10, n]) : n + pick([1, 2, 3])); return out.push({ kind: 'tf', topic: 'lesson', q: pretty(x.slice(0, m.index) + alt + x.slice(m.index + m[0].length)), answer: false, hint: fromDocHint(lang), explain: pretty(x) }); }
        const k = P.keywords.find((k) => wordRe(k, lang).test(x)), o = k && wordChoices(k, P, 1)[0];
        if (k && o && !wordRe(o, lang).test(x)) out.push({ kind: 'tf', topic: 'lesson', q: pretty(x.replace(wordRe(k, lang), o)), answer: false, hint: fromDocHint(lang), explain: pretty(x) });
      });
      an.defs.forEach((d, i) => { const other = an.defs[(i + 1) % an.defs.length]; const tr = i % 2 === 0 || an.defs.length < 2;
        out.push({ kind: 'tf', topic: 'vocabulary', q: `${d.term}: ${tr ? d.def : other.def}`, answer: tr, hint: fromDocHint(lang), explain: `${d.term}: ${d.def}` }); });
      return out;
    },
    input(P, an, lang) {
      const out = [];
      P.eqs.forEach((f) => out.push({ ...fromEquation(f, lang, 'input'), hint: fromDocHint(lang) }));
      P.numSents.forEach((x) => { const g = gapIn(x, P, lang, 'num'); if (g) out.push({ kind: 'input', topic: 'numbers', q: pretty(g.q), answer: +g.ans, hint: L(lang, 'Type the missing number from your lesson.', 'اكتب العدد الناقص من درسك.'), explain: pretty(x) }); });
      an.fractions.forEach(([n, d]) => { const g = gcd(n, d); if (g > 1 && d / g <= 12) out.push({ kind: 'input', topic: 'fractions', q: L(lang, `${n}/${d} = ?/${d / g}`, `${n}/${d} = ؟/${d / g}`), answer: n / g, hint: L(lang, `Divide the top and bottom by ${g}.`, `اقسم البسط والمقام على ${g}.`), explain: `${n}/${d} = ${n / g}/${d / g}` }); });
      return out;
    },
    match(P, an, lang) {
      const out = [], chunks = (a, n) => { const r = []; for (let i = 0; i + 2 < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
      chunks(an.defs, 4).forEach((ds) => out.push({ kind: 'match', topic: 'vocabulary', q: L(lang, 'Match each word with its meaning', 'صِل كل كلمة بمعناها'), pairs: ds.map((d) => [d.term, d.def.length > 70 ? d.def.slice(0, 68) + '…' : d.def]), hint: L(lang, 'Start with the words you are sure about.', 'ابدأ بالكلمات التي تعرفها جيداً.'), explain: ds.map((d) => `${d.term}: ${d.def}`).join(' · ') }));
      chunks(uniqBy(P.eqs, (f) => fmt(f.res)), 4).forEach((fs) => out.push({ kind: 'match', topic: 'numbers', q: L(lang, 'Match each calculation with its answer', 'صِل كل عملية بناتجها'), pairs: fs.map((f) => [eqText(f), fmt(f.res)]), hint: L(lang, 'Work out each one, then find its answer.', 'احسب كل عملية ثم ابحث عن ناتجها.'), explain: fs.map((f) => `${eqText(f)} = ${fmt(f.res)}`).join(' · ') }));
      const fr = uniqBy(an.fractions.filter(([n, d]) => gcd(n, d) > 1), ([n, d]) => n / d);
      chunks(fr, 4).forEach((fs) => out.push({ kind: 'match', topic: 'fractions', q: L(lang, 'Match each fraction with its simplest form', 'صِل كل كسر بأبسط صورة له'), pairs: fs.map(([n, d]) => [`${n}/${d}`, `${n / gcd(n, d)}/${d / gcd(n, d)}`]), hint: L(lang, 'Divide the top and bottom by the same number.', 'اقسم البسط والمقام على العدد نفسه.'), explain: fs.map(([n, d]) => `${n}/${d} = ${n / gcd(n, d)}/${d / gcd(n, d)}`).join(' · ') }));
      return out;
    },
    drag(P, an, lang) {
      const out = [];
      uniqBy([...P.kwSents, ...P.numSents], (x) => x).forEach((x) => { const g = gapIn(x, P, lang); if (!g) return;
        const wrong = g.type === 'num' ? numChoices(g.ans) : wordChoices(g.ans, P, 3, x); if (wrong.length < 2) return;
        out.push({ kind: 'drag', topic: g.type === 'num' ? 'numbers' : 'vocabulary', q: pretty(g.q), ...txtOptions(g.type === 'num' ? fmt(+g.ans) : g.ans, wrong), hint: L(lang, 'Drag the card that completes the sentence from your lesson.', 'اسحب البطاقة التي تكمل جملة الدرس.'), explain: pretty(x) }); });
      P.eqs.forEach((f) => out.push({ kind: 'drag', topic: 'numbers', q: `${eqText(f)} = _____`, ...txtOptions(fmt(f.res), numChoices(f.res)), hint: fromDocHint(lang), explain: `${eqText(f)} = ${fmt(f.res)}` }));
      return out;
    },
    order(P, an, lang) {
      const out = [];
      P.steps.forEach((st) => out.push({ kind: 'order', topic: 'lesson', q: L(lang, 'Put the steps in the right order', 'رتّب الخطوات بالترتيب الصحيح'), items: st.slice(0, 6).map(pretty), hint: L(lang, 'What do you do first in the lesson?', 'ماذا تفعل أولاً في الدرس؟'), explain: st.slice(0, 6).map((x, i) => `${i + 1}. ${pretty(x)}`).join('  ') }));
      const byRes = uniqBy(P.eqs, (f) => f.res);
      for (let i = 0; i + 3 <= byRes.length && out.length < 8; i += 4) { const fs = byRes.slice(i, i + 4).sort((a, b) => a.res - b.res);
        out.push({ kind: 'order', topic: 'numbers', q: L(lang, 'Order the calculations from the smallest answer to the largest', 'رتّب العمليات من أصغر ناتج إلى أكبر ناتج'), items: fs.map(eqText), hint: L(lang, 'Work out each answer first.', 'احسب ناتج كل عملية أولاً.'), explain: fs.map((f) => `${eqText(f)} = ${fmt(f.res)}`).join(' < ') }); }
      const fr = uniqBy(an.fractions, ([n, d]) => n / d);
      if (fr.length >= 3) { const fs = fr.slice(0, 5).sort((a, b) => a[0] / a[1] - b[0] / b[1]); out.push({ kind: 'order', topic: 'fractions', q: L(lang, 'Order the fractions from smallest to largest', 'رتّب الكسور من الأصغر إلى الأكبر'), items: fs.map(([n, d]) => `${n}/${d}`), hint: L(lang, 'Change them to decimals or use a common denominator.', 'حوّلها إلى أعداد عشرية أو وحّد المقامات.'), explain: fs.map(([n, d]) => `${n}/${d}`).join(' < ') }); }
      const ns = P.nums.filter((n) => n !== 0);
      for (let i = 0; i + 4 <= ns.length && out.length < 10; i += 5) { const g = ns.slice(i, i + 5).sort((a, b) => a - b); out.push({ kind: 'order', topic: 'numbers', q: L(lang, 'Order the numbers from your lesson from smallest to largest', 'رتّب أعداد الدرس من الأصغر إلى الأكبر'), items: g.map(fmt), hint: L(lang, 'Compare the place values from the left.', 'قارن المنازل من اليسار.'), explain: g.map(fmt).join(' < ') }); }
      return out;
    },
  };
  // topic practice is only added when the teacher asks for it (document too short)
  function topicFill(kind, an, opts, lang, need) {
    if (!['mcq', 'tf', 'input'].includes(kind)) return [];
    let topics = Object.entries(an.topics).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!topics.length) topics = DEFAULTS[opts.grade] || DEFAULTS[[4, 5, 6, 8][levelOf(opts.grade) - 1]] || DEFAULTS[6];
    const out = []; let g = 0;
    while (out.length < need && g++ < 80) { const k = topics[g % topics.length]; const x = TOPICS[k].gen(levelOf(opts.grade), lang); if (x.kind === kind) out.push({ ...x, topic: k, src: 'topic' }); }
    return out;
  }
  function generateFromDoc(an, opts = {}) {
    const lang = opts.lang || an.lang || 'en', types = (opts.types && opts.types.length ? opts.types : TYPES).filter((t) => BUILD[t]), per = Math.max(1, Math.min(15, opts.perType || 5));
    const P = pools(an), acts = [], counts = {}, found = {};
    for (const t of types) {
      const cands = uniqBy(BUILD[t](P, an, lang).filter((a) => a && a.q && (a.kind !== 'mcq' && a.kind !== 'drag' || (a.options && a.options.length >= 2 && a.answer >= 0))), (a) => a.q + '|' + (a.items || a.pairs || '').toString());
      found[t] = cands.length;
      let chosen = shuffle(cands).slice(0, per).map((a) => ({ ...a, src: a.src || 'doc' }));
      if (chosen.length < per && opts.extra) chosen = chosen.concat(topicFill(t, an, opts, lang, per - chosen.length));
      counts[t] = chosen.length;
      chosen.forEach((a) => acts.push(finalize(a, lang)));
    }
    return { acts, counts, found, missing: types.filter((t) => !counts[t]) };
  }


  /* ======================================================================
   * Questions exactly as written in the PDF.
   * Reads multiple choice (A–D), true/false, matching (Column A / Column B)
   * and short-answer questions, keeps their wording and order, and works out
   * the correct answer when it is a calculation the code can check.
   * Anything it cannot check is returned with answer = null for the teacher.
   * ==================================================================== */
  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  const clean1 = (x) => String(x).replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/[𝑎-𝑧]/gu, (c) => String.fromCharCode(c.codePointAt(0) - 0x1d44e + 97)).replace(/\s+/g, ' ').trim();
  // numeric value of an answer such as "−3/4", "√18", "x = 7", "13 cm", "SAR 204", "(3, 4)"
  function val(x) {
    let t = clean1(x).replace(/[−–]/g, '-').replace(/^(?:[a-z]\s*=\s*)/i, '').replace(/\b(?:SAR|cm|mm|km|m|kg|g|units?|degrees?|°|%)\b|°|%/gi, '').trim();
    const pt = t.match(/^\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/); if (pt) return { pt: [+pt[1], +pt[2]] };
    let m;
    if ((m = t.match(/^(-?)\s*√\s*(\d+(?:\.\d+)?)$/))) return { v: (m[1] ? -1 : 1) * Math.sqrt(+m[2]), root: +m[2] };
    if (/^-?π$/.test(t)) return { v: t[0] === '-' ? -Math.PI : Math.PI, pi: true };
    if ((m = t.match(/^(-?\d+)\s*\/\s*(\d+)$/))) return { v: +m[1] / +m[2] };
    if ((m = t.match(/^-?\d+(?:\.\d+)?$/))) return { v: +t };
    return null;
  }
  // safe calculator for + − × ÷ ^ powers, √, |x|, ⌊x⌋, ⌈x⌉, brackets, fractions; returns NaN when it is not plain arithmetic
  function calc(expr, vars = {}) {
    let s0 = clean1(expr).replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => '^(' + [...m].map((c) => SUP[c]).join('') + ')');
    if (/\d\s+\d/.test(s0)) return NaN; // "25 1/2" lost its superscript in the PDF: don't guess
    s0 = s0.replace(/\s+/g, '');
    let i = 0;
    const peek = () => s0[i], eat = (c) => (s0[i] === c ? (i++, true) : false);
    function num() { const m = s0.slice(i).match(/^\d+(?:\.\d+)?/); if (!m) return NaN; i += m[0].length; return +m[0]; }
    function atom() {
      if (eat('(')) { const v = add(); if (!eat(')')) throw 0; return v; }
      if (eat('|')) { const v = add(); if (!eat('|')) throw 0; return Math.abs(v); }
      if (eat('⌊')) { const v = add(); if (!eat('⌋')) throw 0; return Math.floor(v); }
      if (eat('⌈')) { const v = add(); if (!eat('⌉')) throw 0; return Math.ceil(v); }
      if (eat('√')) return Math.sqrt(pow());
      if (eat('π')) return Math.PI;
      const c = peek();
      if (c && /[a-z]/i.test(c) && Object.prototype.hasOwnProperty.call(vars, c.toLowerCase())) { i++; return vars[c.toLowerCase()]; }
      const n = num(); if (Number.isNaN(n)) throw 0; return n;
    }
    function pow() { let b = atom(); if (eat('^')) { const e = unary(); b = Math.pow(b, e); } return b; }
    function unary() { if (eat('-')) return -unary(); if (eat('+')) return unary(); return pow(); }
    function mul() { let v = unary(); for (;;) { if (eat('*')) v *= unary(); else if (eat('/')) v /= unary(); else if (peek() && /[(\d√a-zπ]/i.test(peek()) && i > 0) v *= unary(); else return v; } }
    function add() { let v = mul(); for (;;) { if (eat('+')) v += mul(); else if (eat('-')) v -= mul(); else return v; } }
    try { const v = add(); return i === s0.length ? v : NaN; } catch (e) { return NaN; }
  }
  const close = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
  const listNums = (x) => (clean1(x).replace(/[−–]/g, '-').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const one = (arr) => { const k = arr.map((x, i) => (x ? i : -1)).filter((i) => i >= 0); return k.length === 1 ? k[0] : null; };
  const isSq = (n) => Number.isInteger(Math.sqrt(n));
  function seqInfo(nums) { if (nums.length < 3) return null; const d = nums[1] - nums[0], r = nums[0] ? nums[1] / nums[0] : NaN;
    if (nums.every((x, i) => !i || close(x - nums[i - 1], d))) return { d, next: (k) => nums[0] + (k - 1) * d, ar: true };
    if (Number.isFinite(r) && nums.every((x, i) => !i || close(x / nums[i - 1], r))) return { r, next: (k) => nums[0] * r ** (k - 1), ar: false };
    return null; }
  function tableOf(ctx) { const L = ctx.map(clean1).filter(Boolean), rows = []; for (let i = 0; i + 1 < L.length; i++) { if (/^[A-Za-z][A-Za-z .'-]*$/.test(L[i]) && /^-?\d+(?:\.\d+)?$/.test(L[i + 1])) { rows.push([L[i], +L[i + 1]]); i++; } } return rows; }

  // returns the index of the right option, or null
  function solveMcq(stem, opts, ctx = []) {
    const q = clean1(stem), lq = q.toLowerCase(), V = opts.map(val), num = V.map((v) => (v && 'v' in v ? v.v : NaN)), allNum = num.every(Number.isFinite);
    const pick = (target) => one(num.map((x) => close(x, target)));
    const pickPt = (a, b) => one(V.map((v) => v && v.pt && close(v.pt[0], a) && close(v.pt[1], b)));
    let m;
    // greatest / least of the options, or of a table
    const most = /\b(greatest|largest|highest|most|maximum)\b/.test(lq), least = /\b(least|smallest|lowest|fewest|minimum)\b/.test(lq);
    const tb0 = tableOf(ctx);
    if (/difference between the (?:greatest|largest|highest|most) and (?:the )?(?:least|smallest|lowest|fewest)/.test(lq) && tb0.length >= 2) { const vs = tb0.map((r) => r[1]); return pick(Math.max(...vs) - Math.min(...vs)); }
    if ((most || least) && /\b(which|who|what)\b/.test(lq) && !/\b(difference|sum|total|how many|value of|together|altogether|combined)\b/.test(lq)) {
      if (allNum && !/[=+×÷]/.test(q.replace(/^.*?[:?]/, ''))) { const t = most ? Math.max(...num) : Math.min(...num); return pick(t); }
      const tb = tableOf(ctx); if (tb.length >= 2) { const t = (most ? Math.max : Math.min)(...tb.map((r) => r[1])); const w = tb.filter((r) => r[1] === t); if (w.length === 1) return one(opts.map((o) => clean1(o).toLowerCase() === w[0][0].toLowerCase())); }
    }
    if (/\birrational\b/.test(lq)) return one(V.map((v) => v && (v.pi || (v.root !== undefined && !isSq(v.root)))));
    if (/\brational\b/.test(lq)) return one(V.map((v) => v && !(v.pi || (v.root !== undefined && !isSq(v.root)))));
    // statistics on a list written in the question
    const L = (lq.replace(/[−–]/g, '-').match(/(?:of|are|data set:?|set:|numbers?|values?|data:?)\s*((?:-?\d+(?:\.\d+)?\s*,\s*)+-?\d+(?:\.\d+)?(?:\s*,?\s*and\s+-?\d+(?:\.\d+)?)?)(?!\d|\.\d|\s*,\s*\d)/) || [])[1];
    if (L) { const xs = listNums(L), sorted = xs.slice().sort((a, b) => a - b), n = xs.length;
      if (/\bmean\b|\baverage\b/.test(lq)) return pick(xs.reduce((a, b) => a + b, 0) / n);
      if (/\bmedian\b/.test(lq)) return pick(n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2);
      if (/\brange\b/.test(lq)) return pick(sorted[n - 1] - sorted[0]);
      const sq = seqInfo(xs);
      if (sq && /common difference/.test(lq) && sq.ar) return pick(sq.d);
      if (sq && /common ratio/.test(lq) && !sq.ar) return pick(sq.r);
    }
    // sequences: "next term: 12, 9, 6", "fifth term of 2, 6, 10"
    if ((m = lq.match(/(next|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)) term(?: of)?:?\s*((?:-?\d+(?:\.\d+)?\s*,\s*){2,}-?\d+(?:\.\d+)?)/))) {
      const xs = listNums(m[2]), sq = seqInfo(xs); const W = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
      const k = m[1] === 'next' ? xs.length + 1 : W[m[1]] || parseInt(m[1]); if (sq) return pick(sq.next(k)); }
    if ((m = lq.match(/common (difference|ratio)(?: of)?:?\s*((?:-?\d+(?:\.\d+)?\s*,\s*){2,}-?\d+(?:\.\d+)?)/))) { const sq = seqInfo(listNums(m[2])); if (sq) return pick(m[1] === 'difference' ? sq.d : sq.r); }
    // between which consecutive integers is √n
    if ((m = q.match(/between which (?:two )?consecutive (?:integers|whole numbers) is √\s*(\d+)/i))) { const r = Math.floor(Math.sqrt(+m[1])); return one(opts.map((o) => { const n2 = listNums(o); return n2.length === 2 && n2[0] === r && n2[1] === r + 1; })); }
    // slope through two points
    const pts = [...q.replace(/[−–]/g, '-').matchAll(/\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g)].map((x) => [+x[1], +x[2]]);
    if (/\bslope\b/.test(lq) && pts.length === 2) return pick((pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]));
    if (/reflect/.test(lq) && pts.length === 1) { const [a, b] = pts[0]; if (/y-axis/.test(lq)) return pickPt(-a, b); if (/x-axis/.test(lq)) return pickPt(a, -b); if (/origin/.test(lq)) return pickPt(-a, -b); }
    if (/translat|moved?|shift/.test(lq) && pts.length === 1 && (m = lq.match(/(\d+) units? (left|right|up|down)(?:\s+and\s+(\d+) units? (left|right|up|down))?/))) { let [a, b] = pts[0]; const mv = (n, d) => { n = +n; if (d === 'left') a -= n; if (d === 'right') a += n; if (d === 'up') b += n; if (d === 'down') b -= n; }; mv(m[1], m[2]); if (m[3]) mv(m[3], m[4]); return pickPt(a, b); }
    // Pythagoras
    if ((m = lq.match(/legs? (?:of |measuring )?(\d+(?:\.\d+)?)\s*\w*\s*and\s*(\d+(?:\.\d+)?)/)) || ((/diagonal|hypotenuse/.test(lq)) && (m = lq.match(/(\d+(?:\.\d+)?)\s*\w*\s*(?:wide|long|by)\D+(\d+(?:\.\d+)?)/)))) return pick(Math.hypot(+m[1], +m[2]));
    // percentages
    if ((m = lq.match(/(\d+(?:\.\d+)?)\D{0,40}?(reduced|decreased|discount(?:ed)?|increased|raised|marked up)\s*(?:by)?\s*(\d+(?:\.\d+)?)\s*%/)) || (m = lq.match(/(\d+(?:\.\d+)?)\D{0,40}?(\d+(?:\.\d+)?)\s*%\s*(off|discount|increase|decrease)/))) {
      let base, p, up; if (m[3] && /off|discount|increase|decrease/.test(m[3])) { base = +m[1]; p = +m[2]; up = m[3] === 'increase'; } else { base = +m[1]; p = +m[3]; up = /increase|raise|mark/.test(m[2]); }
      if (/sale price|new price|final|after|now|cost now|price/.test(lq)) return pick(base * (1 + (up ? 1 : -1) * p / 100)); }
    if ((m = lq.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/))) return pick(+m[1] * +m[2] / 100);
    // probability with coloured counters
    const parts = [...lq.matchAll(/(\d+)\s+(red|blue|green|yellow|white|black|orange|purple|pink)/g)];
    if (/probability/.test(lq) && parts.length >= 2) { const tot = parts.reduce((a, x) => a + +x[1], 0); const not = /\bnot\b/.test(lq);
      const want = parts.find((x) => new RegExp(`(?:choosing|picking|selecting|draw(?:ing)?|getting|is|a|an)\\s+(?:not\\s+)?${x[2]}\\b`).test(lq.split('probability')[1] || ''));
      if (want) { const pr = not ? (tot - +want[1]) / tot : +want[1] / tot; return pick(pr); } }
    // counting outcomes
    if (/how many (?:different )?(?:outfits|combinations|ways|outcomes|choices|meals|pairs)/.test(lq) && (m = lq.match(/(\d+) different[^.]*?\band\s+(\d+) different/))) return pick(+m[1] * +m[2]);
    // solve an equation in x: test each option
    const eqs = (q.replace(/[−–]/g, '-').match(/[-\dxy(][\dxy\s+\-×÷*/().^²³⁴⁵]*=\s*[-\dxy(][\dxy\s+\-×÷*/().^²³⁴⁵]*/gi) || []).map((e) => e.trim().replace(/[\s.]+$/, '')).filter((e) => /[xy]/i.test(e) && e.split('=').every((x) => x.trim()));
    if (/\bsolve\b|satisf|solution/.test(lq) && eqs.length) {
      const holds = (vars) => eqs.every((e) => { const [l, r] = e.split('='); return close(calc(l, vars), calc(r, vars)); });
      if (V.every((v) => v && v.pt)) return one(V.map((v) => holds({ x: v.pt[0], y: v.pt[1] })));
      if (allNum && eqs.every((e) => !/y/i.test(e))) return one(num.map((x) => holds({ x })));
    }
    // plain arithmetic: "Evaluate: −2/3 + 5/6", "Simplify (2³ × 2⁵) ÷ 2⁴"
    if ((m = q.match(/(?:evaluate|simplify|calculate|compute|work out|find the value of|what is)\s*:?\s*([^?]+?)[.?]?$/i)) && allNum) { const v = calc(m[1]); if (Number.isFinite(v)) return pick(v); }
    return null;
  }
  // true / false statements that are pure arithmetic or sequence facts
  function solveTf(stmt) {
    const q = clean1(stmt).replace(/[.]$/, ''), lq = q.toLowerCase(); let m;
    if ((m = lq.match(/common (difference|ratio) of ((?:-?\d+(?:\.\d+)?\s*,\s*)+-?\d+(?:\.\d+)?)(?:,?\s*\.\.\.)? is (-?\d+(?:\.\d+)?)/))) { const sq = seqInfo(listNums(m[2].replace(/[−–]/g, '-'))); if (sq) return close(m[1] === 'difference' ? sq.d : sq.r, +m[3]); }
    if (/^[\d\s+\-−–×÷*/().,^|⌊⌋⌈⌉√π⁰¹²³⁴⁵⁶⁷⁸⁹=]+$/.test(q) && (q.match(/=/g) || []).length === 1) { const [l, r] = q.split('='); const a = calc(l), b = calc(r); if (Number.isFinite(a) && Number.isFinite(b)) return close(a, b); }
    return null;
  }

  const SECTION = /^\s*(?:[A-H][.)]\s+|section\s+\w+\s*[:.-]?\s*|part\s+\w+\s*[:.-]?\s*)?(multiple[- ]choice|matching|true\s*(?:or|\/)\s*false|short[- ]answer|fill[- ]in(?: the blanks?)?|complete|word problems?|open[- ]ended)\b/i;
  const sectionKind = (x) => { const l = x.toLowerCase(); return /matching/.test(l) ? 'match' : /true/.test(l) ? 'tf' : /short|fill|complete|word|open/.test(l) ? 'short' : 'mcq'; };
  const NOISE = /^(?:_{3,}|\.{4,}|-{4,}|page \d+.*|name\s*:.*|date\s*:.*|score\s*:.*|class\s*:.*|grade\s*\/\s*class.*|teacher use.*|student copy.*)$/i;

  function parsePdf(text) {
    const pages = String(text).split('\f');
    const raw = []; pages.forEach((pg, pi) => pg.split('\n').forEach((l) => raw.push({ t: clean1(l), page: pi + 1, rawl: l })));
    const out = []; let sec = 'mcq', cur = null, topic = '';
    const H1 = /^(\d{1,3})\s*[.)]\s+(.+)$/, H2 = /^(\d{2})\s{1,}([A-Za-z][A-Za-z ,&/:'()-]{2,60}?)(?:\s+[\d-]{5,})?$/, H3 = /^([A-Z][A-Za-z ,&/:'()-]{2,60}?)\s+(\d{2})$/;
    const flush = () => { if (cur) out.push(cur); cur = null; };
    for (let k = 0; k < raw.length; k++) {
      const { t: line, page } = raw[k]; if (!line) continue;
      if (SECTION.test(line) && line.length < 70) { flush(); sec = sectionKind(line); continue; }
      let m;
      if (sec === 'match') { if (!cur || cur.sec !== 'match' || /^questions?\s+\d+\s*[–-]\s*\d+/i.test(line) || /column a/i.test(line) && cur.lines.some((x) => /____/.test(x))) { flush(); cur = { sec: 'match', lines: [], page, topic }; } if (!/column a\s+column b/i.test(line) && !/^questions?\s+\d/i.test(line) && !/^match each/i.test(line)) cur.lines.push(line); continue; }
      if ((m = line.match(H1)) && !/^[A-D][.)]/.test(line)) { flush(); cur = { sec, n: +m[1], lines: [m[2]], page, topic }; continue; }
      if ((m = line.match(H2)) || (m = line.match(H3))) { const isH3 = !/^\d/.test(line); const n = +(isH3 ? m[2] : m[1]), tp = (isH3 ? m[1] : m[2]).trim();
        if (n >= 1 && n <= 60 && !/^(name|date|score|class|grade|worksheet)/i.test(tp)) { flush(); topic = tp; cur = { sec, n, lines: [], page, topic: tp }; continue; } }
      if (cur) cur.lines.push(line);
    }
    flush();
    const acts = [];
    for (const b of out) {
      if (b.sec === 'match') { const a = parseMatch(b.lines); if (a) acts.push({ ...a, page: b.page }); continue; }
      const body = b.lines.join('\n');
      const om = body.match(/(?:^|\s)A[.)]\s+([\s\S]*?)\s+B[.)]\s+([\s\S]*?)\s+C[.)]\s+([\s\S]*?)\s+D[.)]\s+([^\n]*)/);
      const pre = (om ? body.slice(0, om.index) : body).split('\n').map((x) => x.trim()).filter((x) => x && !NOISE.test(x) || /^-?\d+(?:\.\d+)?$/.test(x));
      if (!pre.length) continue;
      // the stem runs until a line that ends a sentence; the other lines are a table or a formula
      let si = pre.findIndex((x) => /[?.:)]\s*$|\(_+\)\s*$/.test(x)); if (si < 0) si = Math.min(pre.length - 1, 1);
      const qi = pre.findIndex((x, k) => k > si && /\?\s*$/.test(x) && /[a-z]{3}/i.test(x)); if (qi > si && pre.slice(si + 1, qi + 1).every((x) => /[a-z]{3}/i.test(x))) si = qi;
      let stem = pre.slice(0, si + 1).join(' ').replace(/\s+/g, ' ').trim(); const ctx = pre.slice(si + 1).filter((x) => !/^_+$/.test(x));
      if (om) {
        const options = [om[1], om[2], om[3], om[4]].map((x) => clean1(x.replace(/\s{2,}.*$/, '').replace(/\n[\s\S]*$/, '')));
        if (options.some((o) => !o)) continue;
        const pic = /\b(shown|graph|diagram|figure|picture|chart|plot|drawn|below)\b/i.test(stem) || (ctx.length > 0 && ctx.every((x) => /^[\d\s.,-]*$|^[A-D](\s+[A-D])*$/.test(x)));
        const table = pic ? [] : tableOf(ctx), cx = pic ? [] : ctx.slice(0, 12);
        const ans = solveMcq(stem, options, pic ? [] : ctx);
        acts.push({ kind: 'mcq', topic: b.topic || 'pdf', num: b.n, q: stem, ctx: table.length ? [] : cx, table, options, answer: ans, auto: ans !== null, pic, page: b.page });
        continue;
      }
      const tfm = stem.match(/^(.*?)\s*\(\s*_{2,}\s*\)\s*$/);
      if (b.sec === 'tf' || tfm) { const st = (tfm ? tfm[1] : stem).trim(); const ans = solveTf(st); acts.push({ kind: 'tf', topic: b.topic || 'pdf', num: b.n, q: st, answer: ans, auto: ans !== null, page: b.page }); continue; }
      if (b.sec === 'short' || b.sec === 'mcq') { const full = [stem, ...ctx.filter((x) => !/^\d{1,3}$/.test(x))].join(' ').replace(/\s+\d{1,3}$/, '').replace(/\s+/g, ' ').trim(); if (full.length >= 6) acts.push({ kind: 'input', topic: b.topic || 'pdf', num: b.n, q: full, answer: null, auto: false, page: b.page, short: true }); }
    }
    return acts.map((a) => ({ ...a, src: 'pdf' }));
  }
  // "66. ____ Common difference of 2, 6, 10  A. 4" rows, with the right column letters mixed in
  function parseMatch(lines) {
    const txt = ' ' + lines.join(' ').replace(/\s+/g, ' ') + ' ';
    const rights = [], re = /\s([A-H])\.\s+(.+?)(?=\s+\d{1,3}\.\s*_{2,}|\s+[A-H]\.\s|\s*$)/g; let m;
    const marks = []; while ((m = re.exec(txt))) { rights.push([m[1], m[2].trim()]); marks.push([m.index, m.index + m[0].length]); }
    let left = txt; for (const [a, b] of marks.slice().reverse()) left = left.slice(0, a) + ' ' + left.slice(b);
    const L = [...left.matchAll(/(\d{1,3})\.\s*_{2,}\s*(.+?)(?=\s+\d{1,3}\.\s*_{2,}|\s*$)/g)].map((x) => ({ n: +x[1], t: x[2].trim() }));
    if (L.length < 2 || rights.length < 2) return null;
    return { kind: 'match', topic: 'pdf', num: L[0].n, q: 'Match each item in Column A with Column B', lefts: L.map((x) => x.t), lnums: L.map((x) => x.n), rights: rights.map((r) => r[1].replace(/([A-Za-z)])\s+\d{1,3}$/, '$1')), letters: rights.map((r) => r[0]), key: L.map(() => null), answer: null, auto: false, src: 'pdf' };
  }
  // look for an answer key printed in the PDF: "1. B  2. D" or "1-B"
  function answerKey(text) { const m = String(text).match(/answer\s*key|answers\s*[:\n]/i); if (!m) return {}; const key = {}; for (const x of String(text).slice(m.index, m.index + 3000).matchAll(/\b(\d{1,3})\s*[.):-]\s*([A-E]|true|false|T|F)\b/gi)) key[+x[1]] = x[2].toUpperCase(); return key; }
  function fromPdf(text) {
    const acts = parsePdf(text), key = answerKey(text);
    for (const a of acts) { const k = key[a.num]; if (!k) continue;
      if (a.kind === 'mcq' && /^[A-D]$/.test(k)) { a.answer = 'ABCD'.indexOf(k); a.auto = 'key'; }
      if (a.kind === 'tf' && /^(T|F|TRUE|FALSE)$/.test(k)) { a.answer = k[0] === 'T'; a.auto = 'key'; } }
    // the same question printed twice (two copies of a worksheet) is kept once
    return uniqBy(acts, (a) => a.kind + '|' + a.q + '|' + (a.options || a.lefts || []).join('|')).map((a) => ({ ...a, id: uid(), pts: 10 }));
  }

  /* ---------- practice built from a student's mistakes ---------- */
  function practiceFrom(wrong, opts = {}) {
    const lang = opts.lang || 'en', lvl = levelOf(opts.grade), out = [];
    for (const w of wrong) {
      if (w.seed && OPS[w.seed.op]) { for (let k = 0; k < 2; k++) out.push(finalize({ ...fromEquation(similarEquation(w.seed), lang, k ? 'mcq' : 'input'), src: 'practice', hint: L(lang, 'Like the one you missed: go slowly and check your answer.', 'مثل السؤال الذي أخطأت فيه: تمهّل وتحقّق من إجابتك.') }, lang)); continue; }
      if (w.topic && TOPICS[w.topic]) { for (let k = 0; k < 2; k++) out.push(finalize({ ...TOPICS[w.topic].gen(lvl, lang), topic: w.topic, src: 'practice' }, lang)); continue; }
      if (w.kind === 'match' && w.pairs) { out.push(finalize({ ...w, id: undefined, pairs: shuffle(w.pairs), src: 'practice' }, lang)); continue; }
      if (w.src === 'pdf' && (w.kind === 'tf' || w.kind === 'input')) { out.push(finalize({ ...w, id: undefined, src: 'practice' }, lang)); continue; }
      if (w.kind === 'order' && w.items) { out.push(finalize({ ...w, id: undefined, src: 'practice' }, lang)); continue; }
      if ((w.kind === 'mcq' || w.kind === 'drag') && w.options) { const o = shuffle(w.options); out.push(finalize({ ...w, id: undefined, options: o, answer: o.indexOf(w.options[w.answer]), src: 'practice' }, lang)); }
    }
    return out.slice(0, opts.max || 10);
  }

  /* ---------- key points sheet ---------- */
  function keyPoints(an, lang) {
    lang = lang || an.lang;
    const topics = Object.entries(an.topics).sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 5);
    return {
      topics: topics.map((k) => ({ name: TOPICS[k][lang === 'ar' ? 'ar' : 'en'], rule: TOPICS[k].rule[lang === 'ar' ? 1 : 0] })),
      definitions: an.defs,
      examples: an.facts.slice(0, 8).map((f) => `${fmt(f.a)} ${SHOW[f.op]} ${fmt(f.b)} = ${fmt(f.res)}`),
    };
  }

  window.MathGen = { analyse, generate, generateFromDoc, fromPdf, solveMcq, solveTf, calc, TYPES, practiceFrom, keyPoints, TOPICS, normalise };
})();
