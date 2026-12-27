# younus-ms.github.io — صفحة المشاريع · Projects page

<div dir="rtl">

هذا المستودع هو جذر موقع GitHub Pages للحساب: <https://younus-ms.github.io>

فيه شيئان:

- `index.html` — صفحة تعريف بمشاريع الحساب، عربي وإنجليزي، تعمل من ملف واحد بلا مكتبات خارجية وبلا أي اتصال بالشبكة وقت التشغيل غير روابط المستودعات نفسها.
- `.well-known/assetlinks.json` — ملف التحقق الذي يسمح لتطبيق «مِشية» على أندرويد بفتح صفحته كتطبيق كامل الشاشة. **لا تحذفه ولا تغيّر مساره.**

## كيف تُحدَّث الصفحة

```bash
node build.mjs
```

السكربت يقرأ من GitHub مباشرة (بلا أي اعتماد على الذاكرة): قائمة المستودعات العامة، ووصف كل مستودع، ولغته، وموضوعاته، ثم أول سطور من `README` كل مستودع لاستخراج الاسم العربي والإنجليزي والوصف المختصر. ثم يكتب `index.html` و`projects.json`.

- يحتاج Node 18 أو أحدث، ولا يحتاج أي حزمة.
- متغيّر اختياري: `GITHUB_TOKEN=...` لرفع حد طلبات واجهة GitHub من 60 إلى 5000 في الساعة. بدونه يكفي الطلب الواحد الذي تقرأه الصفحة عادةً.
- الأسماء والأقسام التي لا تستطيع القواعد الآلية ضبطها (اسم عربي غير موجود في الـ README، أو مستودع بلا موضوعات) تُضبط يدويًا في `OVERRIDES` داخل `build.mjs`. أضف سطرًا هناك عند ظهور مشروع جديد في القسم الخطأ.
- لا تُضاف أي بيانات شخصية: الصفحة تعرض ما هو منشور أصلًا في المستودعات فقط.

## الأقسام

`build.mjs` يوزّع المشاريع حسب موضوعاتها: تطبيقات تحليل البيانات المفتوحة، ثم التطبيقات وأدوات المحاكاة، ثم الكتب، ثم ما لا ينتمي لبقية الأقسام. والمستودعان `younus-ms` و`younus-ms.github.io` مستبعدان لأنهما ليسا مشروعين.

## اللغة

العربية هي الافتراضية، والاتجاه من اليمين إلى اليسار. زر اللغة يحفظ اختيار الزائر في المتصفح، ويمكن فتح الصفحة مباشرة بالإنجليزية بإضافة `?lang=en` إلى الرابط.

</div>

# younus-ms.github.io — projects page

This repository is the GitHub Pages root of the account: <https://younus-ms.github.io>

It holds two things:

- `index.html` — a bilingual (Arabic/English) page indexing the account's projects. One self-contained file: no external libraries, and no network calls at runtime beyond the repository links themselves.
- `.well-known/assetlinks.json` — the verification file that lets the *Mishi* Android app open its page full screen. **Do not delete it or move it.**

## Regenerating the page

```bash
node build.mjs
```

The script reads GitHub directly: the public repositories, each repository's description, main language and topics, then the first lines of each `README` for the Arabic and English project name and the one-line description. It writes `index.html` and `projects.json`.

- Needs Node 18 or newer, and no packages.
- Optional: `GITHUB_TOKEN=...` raises the GitHub API limit from 60 to 5000 requests an hour. Without it the single listing request the page needs is normally enough.
- Names and sections the automatic rules cannot get right (no Arabic heading in the README, or a repository with no topics yet) are set by hand in `OVERRIDES` inside `build.mjs`. Add an entry there when a new project lands in the wrong section.
- No personal data is added: the page only shows what the repositories already publish.

## Sections

`build.mjs` sorts projects by their topics: open data analysis apps, then applications and simulators, then the books, then anything that fits nowhere else. The `younus-ms` and `younus-ms.github.io` repositories are excluded because they are not projects.

## Language

Arabic is the default, right to left. The language button saves the visitor's choice in the browser, and `?lang=en` opens the page in English directly.
