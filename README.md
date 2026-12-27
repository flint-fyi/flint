<h1 align="center">Flint</h1>

<p align="center">
	[Experimental] A fast, friendly linter for JavaScript, TypeScript, and more.
	❤️‍🔥
</p>

<p align="center">
	<!-- prettier-ignore-start -->
	<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->
	<a href="#contributors" target="_blank"><img alt="👪 All Contributors: 43" src="https://img.shields.io/badge/%F0%9F%91%AA_all_contributors-43-21bb42.svg" /></a>
<!-- ALL-CONTRIBUTORS-BADGE:END -->
	<!-- prettier-ignore-end -->
	<a href="https://github.com/flint-fyi/flint/blob/main/LICENSE.md" target="_blank"><img alt="📝 License: MIT" src="https://img.shields.io/badge/%F0%9F%93%9D_license-MIT-21bb42.svg" /></a>
	<a href="https://codecov.io/gh/flint-fyi/flint" ><img alt="Codecov Badge" src="https://codecov.io/gh/flint-fyi/flint/graph/badge.svg?token=wbfiq2V6e4"/></a>
</p>

<img align="right" alt="A flaming heart atop a brown linter-style squiggly line" height="128" src="https://flint.fyi/logo.png" width="105">

**Flint** is an experimental new _"hybrid"_ linter: one that combines...

- **Ergonomics**: the ease of writing rules in JavaScript or TypeScript
- **Performance**: much of the speed of native linters with intelligent caching and native code for bottlenecking operations

It also brings in several improvements over traditional linter paradigms:

- **Streamlined configuration**: flexible configuration files that still preserve readability
- **Type-aware caching**: significantly improving performance when linting changes to large repositories
- **Unified core**: promoting popular rules to the core project for easier, more reliable inclusion

For deep dives into Flint, see:

- **[Introducing Flint](https://flint.fyi/blog/introducing-flint)**: the core hypotheses Flint is testing out, with why we hope they succeed.
- **[What Flint Does Differently](https://flint.fyi/blog/what-flint-does-differently)**: a full list of the core, developer, and end-user design differences in Flint compared to other linters.

## Usage

Coming soon.

<picture>
	<source media="(prefers-color-scheme: dark)" srcset="./packages/site/src/assets/blog/what-flint-does-differently/flint-interactive-dark.webp">
	<img alt="Flint in --interactive --watch mode reporting a ts/forInArrays violation and suggesting a for-of loop." src="./packages/site/src/assets/blog/what-flint-does-differently/flint-interactive-light.webp">
</picture>

## Development

See [`.github/CONTRIBUTING.md`](./.github/CONTRIBUTING.md), then [`.github/DEVELOPMENT.md`](./.github/DEVELOPMENT.md).
Thanks! ❤️‍🔥

## Contributors

<!-- spellchecker: disable -->
<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/akmalsaiful616-hub"><img src="https://avatars.githubusercontent.com/u/238680086?v=4&size=100" width="100px" height="100px" alt="akmalsaiful616-hub"/><br /><sub><b>akmalsaiful616-hub</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=akmalsaiful616-hub" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/amitreny"><img src="https://avatars.githubusercontent.com/u/57823595?v=4&size=100" width="100px" height="100px" alt="amitreny"/><br /><sub><b>amitreny</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=amitreny" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ArnaudBarre"><img src="https://avatars.githubusercontent.com/u/14235743?v=4&size=100" width="100px" height="100px" alt="Arnaud Barré"/><br /><sub><b>Arnaud Barré</b></sub></a><br /><a href="#ideas-ArnaudBarre" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/AuraFamerCode"><img src="https://avatars.githubusercontent.com/u/241599244?v=4&size=100" width="100px" height="100px" alt="aurafamercode"/><br /><sub><b>aurafamercode</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=aurafamercode" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/auvred"><img src="https://avatars.githubusercontent.com/u/61150013?v=4&size=100" width="100px" height="100px" alt="auvred"/><br /><sub><b>auvred</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/issues?q=author%3Aauvred" title="Bug reports">🐛</a> <a href="#maintenance-auvred" title="Maintenance">🚧</a> <a href="#ideas-auvred" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/flint-fyi/flint/commits?author=auvred" title="Tests">⚠️</a> <a href="https://github.com/flint-fyi/flint/commits?author=auvred" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/commits?author=auvred" title="Code">💻</a> <a href="#blog-auvred" title="Blogposts">📝</a> <a href="#tool-auvred" title="Tools">🔧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://barrymichaeldoyle.com"><img src="https://avatars.githubusercontent.com/u/4674486?v=4&size=100" width="100px" height="100px" alt="Barry Michael Doyle"/><br /><sub><b>Barry Michael Doyle</b></sub></a><br /><a href="#infra-barrymichaeldoyle" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#maintenance-barrymichaeldoyle" title="Maintenance">🚧</a> <a href="https://github.com/flint-fyi/flint/commits?author=barrymichaeldoyle" title="Code">💻</a> <a href="https://github.com/flint-fyi/flint/pulls?q=is%3Apr+reviewed-by%3Abarrymichaeldoyle" title="Reviewed Pull Requests">👀</a> <a href="https://github.com/flint-fyi/flint/commits?author=barrymichaeldoyle" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Abarrymichaeldoyle" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/bmclear"><img src="https://avatars.githubusercontent.com/u/7715393?v=4&size=100" width="100px" height="100px" alt="bmclear"/><br /><sub><b>bmclear</b></sub></a><br /><a href="#maintenance-bmclear" title="Maintenance">🚧</a> <a href="https://github.com/flint-fyi/flint/commits?author=bmclear" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="http://jasik.xyz"><img src="https://avatars.githubusercontent.com/u/10626596?v=4&size=100" width="100px" height="100px" alt="Caleb Jasik"/><br /><sub><b>Caleb Jasik</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/issues?q=author%3Ajasikpark" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://christopher-buss.gitbook.io/portfolio"><img src="https://avatars.githubusercontent.com/u/32301681?v=4&size=100" width="100px" height="100px" alt="Christopher Buss"/><br /><sub><b>Christopher Buss</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=christopher-buss" title="Code">💻</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Achristopher-buss" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/CodeWithRJ006"><img src="https://avatars.githubusercontent.com/u/207972657?v=4&size=100" width="100px" height="100px" alt="codewithrj006"/><br /><sub><b>codewithrj006</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=codewithrj006" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/commits?author=codewithrj006" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/cylewaitforit"><img src="https://avatars.githubusercontent.com/u/54253392?v=4&size=100" width="100px" height="100px" alt="cylewaitforit"/><br /><sub><b>cylewaitforit</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=cylewaitforit" title="Documentation">📖</a> <a href="#tool-cylewaitforit" title="Tools">🔧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Sarthak-commits"><img src="https://avatars.githubusercontent.com/u/203012840?v=4&size=100" width="100px" height="100px" alt="D4TT BOOST"/><br /><sub><b>D4TT BOOST</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=sarthak-commits" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/daocuong11"><img src="https://avatars.githubusercontent.com/u/29220969?v=4&size=100" width="100px" height="100px" alt="daocuong11"/><br /><sub><b>daocuong11</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=daocuong11" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://donisaac.dev"><img src="https://avatars.githubusercontent.com/u/22823424?v=4&size=100" width="100px" height="100px" alt="Don Isaac"/><br /><sub><b>Don Isaac</b></sub></a><br /><a href="#maintenance-donisaac" title="Maintenance">🚧</a> <a href="https://github.com/flint-fyi/flint/commits?author=donisaac" title="Tests">⚠️</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://duy.run"><img src="https://avatars.githubusercontent.com/u/1806772?v=4&size=100" width="100px" height="100px" alt="Duy Hua"/><br /><sub><b>Duy Hua</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=dh1011" title="Documentation">📖</a> <a href="#ideas-dh1011" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://lishaduck.dev"><img src="https://avatars.githubusercontent.com/u/88557639?v=4&size=100" width="100px" height="100px" alt="Eli"/><br /><sub><b>Eli</b></sub></a><br /><a href="#ideas-lishaduck" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/flint-fyi/flint/commits?author=lishaduck" title="Code">💻</a> <a href="#tool-lishaduck" title="Tools">🔧</a> <a href="#maintenance-lishaduck" title="Maintenance">🚧</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Alishaduck" title="Bug reports">🐛</a> <a href="#infra-lishaduck" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="https://github.com/flint-fyi/flint/commits?author=lishaduck" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/commits?author=lishaduck" title="Tests">⚠️</a> <a href="https://github.com/flint-fyi/flint/pulls?q=is%3Apr+reviewed-by%3Alishaduck" title="Reviewed Pull Requests">👀</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://erfouni.ir"><img src="https://avatars.githubusercontent.com/u/232311059?v=4&size=100" width="100px" height="100px" alt="erfouni"/><br /><sub><b>erfouni</b></sub></a><br /><a href="#ideas-Erfouni" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/flint-fyi/flint/commits?author=Erfouni" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/StyleShit"><img src="https://avatars.githubusercontent.com/u/32631382?v=4&size=100" width="100px" height="100px" alt="Evyatar Daud"/><br /><sub><b>Evyatar Daud</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=styleshit" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.linkedin.com/in/francesco-paolo-maturo-1ba4a2449/"><img src="https://avatars.githubusercontent.com/u/241842474?v=4&size=100" width="100px" height="100px" alt="Francesco Maturo"/><br /><sub><b>Francesco Maturo</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=francescomaturo" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://my-portfolio-lfou.vercel.app/"><img src="https://avatars.githubusercontent.com/u/177600273?v=4&size=100" width="100px" height="100px" alt="GOURAV DAS"/><br /><sub><b>GOURAV DAS</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=grvd5678" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/hayatexe"><img src="https://avatars.githubusercontent.com/u/145812188?v=4&size=100" width="100px" height="100px" alt="hayat"/><br /><sub><b>hayat</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=hayatexe" title="Documentation">📖</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://inyomandharma.vercel.app/"><img src="https://avatars.githubusercontent.com/u/50996212?v=4&size=100" width="100px" height="100px" alt="I Nyoman Karma Dharma Nalendra Wardana"/><br /><sub><b>I Nyoman Karma Dharma Nalendra Wardana</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=marst313" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://jaybell.me/"><img src="https://avatars.githubusercontent.com/u/9469090?v=4&size=100" width="100px" height="100px" alt="Jay Bell"/><br /><sub><b>Jay Bell</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=yharaskrik" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://www.joshuakgoldberg.com"><img src="https://avatars.githubusercontent.com/u/3335181?v=4&size=100" width="100px" height="100px" alt="Josh Goldberg ✨"/><br /><sub><b>Josh Goldberg ✨</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=JoshuaKGoldberg" title="Code">💻</a> <a href="#content-JoshuaKGoldberg" title="Content">🖋</a> <a href="https://github.com/flint-fyi/flint/commits?author=JoshuaKGoldberg" title="Documentation">📖</a> <a href="#ideas-JoshuaKGoldberg" title="Ideas, Planning, & Feedback">🤔</a> <a href="#infra-JoshuaKGoldberg" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#maintenance-JoshuaKGoldberg" title="Maintenance">🚧</a> <a href="#projectManagement-JoshuaKGoldberg" title="Project Management">📆</a> <a href="#tool-JoshuaKGoldberg" title="Tools">🔧</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3AJoshuaKGoldberg" title="Bug reports">🐛</a> <a href="https://github.com/flint-fyi/flint/commits?author=JoshuaKGoldberg" title="Tests">⚠️</a> <a href="#blog-JoshuaKGoldberg" title="Blogposts">📝</a> <a href="https://github.com/flint-fyi/flint/pulls?q=is%3Apr+reviewed-by%3AJoshuaKGoldberg" title="Reviewed Pull Requests">👀</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kirkwaiblinger"><img src="https://avatars.githubusercontent.com/u/53019676?v=4&size=100" width="100px" height="100px" alt="Kirk Waiblinger"/><br /><sub><b>Kirk Waiblinger</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=kirkwaiblinger" title="Code">💻</a> <a href="#maintenance-kirkwaiblinger" title="Maintenance">🚧</a> <a href="#ideas-kirkwaiblinger" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/flint-fyi/flint/commits?author=kirkwaiblinger" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kovsu"><img src="https://avatars.githubusercontent.com/u/82451257?v=4&size=100" width="100px" height="100px" alt="Konv Suu"/><br /><sub><b>Konv Suu</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=kovsu" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/commits?author=kovsu" title="Code">💻</a> <a href="#maintenance-kovsu" title="Maintenance">🚧</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Akovsu" title="Bug reports">🐛</a> <a href="#infra-kovsu" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#ideas-kovsu" title="Ideas, Planning, & Feedback">🤔</a> <a href="#tool-kovsu" title="Tools">🔧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/LyMinh85"><img src="https://avatars.githubusercontent.com/u/78840924?v=4&size=100" width="100px" height="100px" alt="lyminh85"/><br /><sub><b>lyminh85</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=lyminh85" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://techmannih.me"><img src="https://avatars.githubusercontent.com/u/125847751?v=4&size=100" width="100px" height="100px" alt="Manish chaudhary "/><br /><sub><b>Manish chaudhary </b></sub></a><br /><a href="#ideas-techmannih" title="Ideas, Planning, & Feedback">🤔</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/lo1tuma"><img src="https://avatars.githubusercontent.com/u/169170?v=4&size=100" width="100px" height="100px" alt="Mathias Schreck"/><br /><sub><b>Mathias Schreck</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/issues?q=author%3Alo1tuma" title="Bug reports">🐛</a> <a href="#ideas-lo1tuma" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/mvanhorn"><img src="https://avatars.githubusercontent.com/u/455140?v=4&size=100" width="100px" height="100px" alt="Matt Van Horn"/><br /><sub><b>Matt Van Horn</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=mvanhorn" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/michaelfaith"><img src="https://avatars.githubusercontent.com/u/8071845?v=4&size=100" width="100px" height="100px" alt="michael faith"/><br /><sub><b>michael faith</b></sub></a><br /><a href="#ideas-michaelfaith" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/flint-fyi/flint/commits?author=michaelfaith" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Amichaelfaith" title="Bug reports">🐛</a> <a href="#maintenance-michaelfaith" title="Maintenance">🚧</a> <a href="#tool-michaelfaith" title="Tools">🔧</a> <a href="https://github.com/flint-fyi/flint/commits?author=michaelfaith" title="Code">💻</a> <a href="#infra-michaelfaith" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="https://github.com/flint-fyi/flint/commits?author=michaelfaith" title="Tests">⚠️</a> <a href="https://github.com/flint-fyi/flint/pulls?q=is%3Apr+reviewed-by%3Amichaelfaith" title="Reviewed Pull Requests">👀</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Roshithapendela"><img src="https://avatars.githubusercontent.com/u/179907377?v=4&size=100" width="100px" height="100px" alt="Pendela Roshitha "/><br /><sub><b>Pendela Roshitha </b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=roshithapendela" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.kolharsam.net"><img src="https://avatars.githubusercontent.com/u/6604943?v=4&size=100" width="100px" height="100px" alt="Sameer Kolhar"/><br /><sub><b>Sameer Kolhar</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=kolharsam" title="Code">💻</a> <a href="#maintenance-kolharsam" title="Maintenance">🚧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Sebas5417"><img src="https://avatars.githubusercontent.com/u/211922686?v=4&size=100" width="100px" height="100px" alt="sebas5417"/><br /><sub><b>sebas5417</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=sebas5417" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Sigmabrogz"><img src="https://avatars.githubusercontent.com/u/122412346?v=4&size=100" width="100px" height="100px" alt="Sigmabro"/><br /><sub><b>Sigmabro</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=sigmabrogz" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/sophalter"><img src="https://avatars.githubusercontent.com/u/322165076?v=4&size=100" width="100px" height="100px" alt="sophalter"/><br /><sub><b>sophalter</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/issues?q=author%3Asophalter" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Tamashoo"><img src="https://avatars.githubusercontent.com/u/72484282?v=4&size=100" width="100px" height="100px" alt="tamashoo"/><br /><sub><b>tamashoo</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=tamashoo" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/tibisabau"><img src="https://avatars.githubusercontent.com/u/96194994?v=4&size=100" width="100px" height="100px" alt="Tiberiu Sabău"/><br /><sub><b>Tiberiu Sabău</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=tibisabau" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://www.irrationalmindsthinkalike.com"><img src="https://avatars.githubusercontent.com/u/5475199?v=4&size=100" width="100px" height="100px" alt="Tyler C Laprade, CFA"/><br /><sub><b>Tyler C Laprade, CFA</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=tylerlaprade" title="Documentation">📖</a> <a href="#ideas-tylerlaprade" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/flint-fyi/flint/commits?author=tylerlaprade" title="Code">💻</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Atylerlaprade" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Vamsi-2581"><img src="https://avatars.githubusercontent.com/u/245859299?v=4&size=100" width="100px" height="100px" alt="Vamsi-2581"/><br /><sub><b>Vamsi-2581</b></sub></a><br /><a href="#ideas-Vamsi-2581" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/hieuvu0611"><img src="https://avatars.githubusercontent.com/u/162115380?v=4&size=100" width="100px" height="100px" alt="watermelon"/><br /><sub><b>watermelon</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=hieuvu0611" title="Code">💻</a> <a href="https://github.com/flint-fyi/flint/commits?author=hieuvu0611" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Yonava"><img src="https://avatars.githubusercontent.com/u/76519301?v=4&size=100" width="100px" height="100px" alt="Yona Alexander Voss-Andreae"/><br /><sub><b>Yona Alexander Voss-Andreae</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=yonava" title="Code">💻</a> <a href="https://github.com/flint-fyi/flint/commits?author=yonava" title="Documentation">📖</a> <a href="https://github.com/flint-fyi/flint/issues?q=author%3Ayonava" title="Bug reports">🐛</a> <a href="https://github.com/flint-fyi/flint/commits?author=yonava" title="Tests">⚠️</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://ziadtaham.github.io/ziad-taha-portfolio"><img src="https://avatars.githubusercontent.com/u/138917054?v=4&size=100" width="100px" height="100px" alt="Ziad Taha"/><br /><sub><b>Ziad Taha</b></sub></a><br /><a href="https://github.com/flint-fyi/flint/commits?author=ziadtaham" title="Code">💻</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->
<!-- spellchecker: enable -->

> ❤️‍🔥 This package was templated with [`create-typescript-app`](https://github.com/JoshuaKGoldberg/create-typescript-app) using the [Bingo framework](https://create.bingo).
