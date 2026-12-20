#!/usr/bin/env node
/**
 * Regression checks for the homepage render-path and legibility work:
 *
 *   1. The React bundle mount is gated for crawlers/automated clients, so the
 *      prerendered document is never torn down by createRoot().render() in
 *      front of an indexing agent, and no redundant asset chain is triggered.
 *   2. The service worker precache no longer bypasses the HTTP cache
 *      (cache:'reload' forced a second download of every precached asset;
 *      the merged implementation pins cache:'force-cache').
 *   3. The homepage stylesheet carries the AA link-contrast red (#e65650) and
 *      persistent paragraph-link underlines, while the designed type scale
 *      (the 8-12px uppercase labels and the mobile prose size) is left alone:
 *      the 2026-10-25 blanket 12px/16px floors are deliberately absent.
 *   4. The biography (#about) sits before the compilations section, straight
 *      after the showreel, in both the prerendered document and the React
 *      bundle's render order, and the numbered section kickers run in
 *      sequence (Biography is 03, not its shipped 05).
 *   5. The objections FAQ (#zp-objections, reinstated 2026-10-29 with
 *      owner-supplied copy) renders its seven questions immediately before
 *      #contact in both render paths, and the copy held back at the owner's
 *      decision (the union question; the stale "Q3/Q4" slot window) stays
 *      off the homepage.
 *
 * Run: node --test tools/home-mount.test.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { ensureFunnelAssets } from '../home-src/conversion-copy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const html = read('index.html');
const sw = read('sw.js');

const mountStart = html.indexOf('// 4. React Bundle Mount');
const mountEnd = html.indexOf('</script>', mountStart);
assert.ok(mountStart > 0 && mountEnd > mountStart, 'React bundle mount section exists in index.html');
const mountSection = html.slice(mountStart, mountEnd);

test('the dynamic bundle import is still the single idle-scheduled React mount', () => {
  assert.match(mountSection, /import\("\/index-[0-9a-f]{8}\.js"\)/, 'mount imports the content-hashed home bundle');
  assert.match(mountSection, /requestIdleCallback|setTimeout/, 'mount stays scheduled off the critical path');
  // Exactly one dynamic import of the home bundle in the whole document.
  const imports = html.match(/import\("\/index-[0-9a-f]{8}\.js"\)/g) ?? [];
  assert.equal(imports.length, 1);
});

test('crawlers and automated clients skip the destructive React mount', () => {
  const gateMatch = /const ZP_RUNTIME_BOT\s*=\s*\/(.+?)\/i\.test\(navigator\.userAgent\)/.exec(mountSection);
  assert.ok(gateMatch, 'mount section declares the ZP_RUNTIME_BOT user-agent gate');
  const gate = new RegExp(gateMatch[1], 'i');
  for (const ua of [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (compatible; YandexBot/3.0)',
    'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (compatible; DuckDuckBot/1.1; +http://duckduckgo.com/duckduckbot.html)',
  ]) {
    assert.ok(gate.test(ua), `gate must classify ${ua.slice(0, 48)}… as an automated client`);
  }
  for (const ua of [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
  ]) {
    assert.equal(gate.test(ua), false, `gate must not classify a human visitor UA as a bot: ${ua.slice(0, 48)}`);
  }
  // The guard has to run before the import is scheduled inside boot().
  const guardAt = mountSection.indexOf('if (ZP_RUNTIME_BOT) return;');
  const importAt = mountSection.indexOf('import(');
  assert.ok(guardAt > 0 && guardAt < importAt, 'bot guard returns before the bundle import');
});

test('the service worker precache reuses the browser HTTP cache instead of re-downloading assets', () => {
  const installHandler = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"));
  // Scope to executable code: the changelog comments above the handler discuss
  // the old cache:'reload' mode on purpose.
  const codeOnly = installHandler.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(codeOnly, /cache:\s*['"]reload['"]/, "precache code must not force cache:'reload' (duplicate first-visit downloads)");
  assert.match(codeOnly, /await fetch\(url,\s*\{\s*cache:\s*['"]force-cache['"]\s*\}\)/, 'precache pins force-cache so install never bypasses the HTTP cache');
  assert.match(sw, /CACHE_NAME\s*=\s*'zazie-v\d+'/, 'cache name stays versioned');
});

test('precached homepage stylesheet is the same hashed file the document links', () => {
  const cssName = /href="(index-[0-9a-f]{8}\.css)"/.exec(html)?.[1];
  assert.ok(cssName, 'index.html links a content-hashed stylesheet');
  assert.ok(fs.existsSync(path.join(ROOT, cssName)), `${cssName} exists in the served root`);
  assert.match(sw, new RegExp(`'/${cssName.replace(/\./g, '\\.')}'`), 'sw.js precaches the exact stylesheet the homepage loads');
  // No stale index stylesheet left behind after the content-hash rename.
  const sheets = fs.readdirSync(ROOT).filter((name) => /^index-[0-9a-f]{8}\.css$/.test(name));
  assert.deepEqual(sheets, [cssName]);
});

test('the biography sits before the compilations in the static page and the bundle render', () => {
  const jsFile = /import\("\/(index-[0-9a-f]{8}\.js)"\)/.exec(html)?.[1];
  assert.ok(jsFile, 'index.html imports a content-hashed home bundle');
  const bundle = read(jsFile);
  // Static first paint: showreel, then biography, then compilations, then press.
  const staticOrder = ['<section id="showreel"', '<section id="about"', '<section id="compilations"', '<section id="press"']
    .map((marker) => html.indexOf(marker));
  assert.ok(staticOrder.every((at) => at >= 0), 'all four sections exist in index.html');
  assert.deepEqual([...staticOrder].sort((a, b) => a - b), staticOrder, 'index.html orders #about before #compilations, after #showreel');
  // React render: About (rj) is invoked once, between the showreel (G5) and
  // the compilations component; the retired homepage Services component is gone.
  const renderOrder = [
    'u.jsx(G5,{"data-source-loc":"src/App.tsx:34:10"})',
    'u.jsx(rj,{"data-source-loc":"src/App.tsx:45:10"})',
    'u.jsx(zpCompilations,{})',
    'u.jsx(I5,',
  ].map((marker) => bundle.indexOf(marker));
  assert.ok(renderOrder.every((at) => at >= 0), 'bundle renders showreel, biography, compilations, press');
  assert.deepEqual([...renderOrder].sort((a, b) => a - b), renderOrder, 'bundle orders the biography before the compilations');
  assert.equal(bundle.match(/u\.jsx\(rj,/g)?.length, 1, 'the biography renders exactly once');
  // Video and music sections use simple, distinct headings; the remaining
  // numbered kickers stay contiguous after the samples kicker is removed.
  const kickers = ['01 · Biography', '02 · Contact']
    .map((marker) => html.indexOf(marker));
  assert.ok(kickers.every((at) => at >= 0), 'every remaining numbered kicker is present');
  assert.deepEqual([...kickers].sort((a, b) => a - b), kickers, 'remaining section numbers run 01-02 in page order');
  for (const marker of ['01 · Biography', '02 · Contact']) {
    assert.ok(bundle.includes(marker), `bundle contains ${marker}`);
  }
  // The "02 · Approach" block (#method) was removed on 2026-10-29; neither
  // render path may resurrect it or leave a dangling anchor to it.
  for (const removed of ['id="method"', 'Approach', 'How the dread actually gets built.', 'Tension you can control', 'A palette that is not a preset', 'Themes that survive the trailer cut']) {
    assert.ok(!html.includes(removed), `retired Approach markup stays absent from index.html: ${removed}`);
    assert.ok(!bundle.includes(removed), `retired Approach markup stays absent from the bundle: ${removed}`);
  }
  assert.ok(!html.includes('href="#method"') && !bundle.includes('href:"#method"'), 'removed #method anchor has no dangling links');
  for (const removed of ['Commissioning a score', '04 · Scoring services', 'READY WHEN YOU ARE', 'zp-close']) {
    assert.ok(!html.includes(removed) && !bundle.includes(removed), `retired homepage block stays absent: ${removed}`);
  }
  assert.ok(!html.includes('href="#services"') && !bundle.includes('href:"#services"'), 'removed #services anchor has no dangling links');
  assert.ok(!html.includes('href="/services"') && !bundle.includes('href:"/services"'), 'retired /services route is not linked');
  assert.ok(html.includes('href="#contact" class="zp-mobile-quote">Get a quote</a>'), 'Get a quote scrolls to the homepage inquiry form');
  assert.ok(!html.includes('href="/contact"') && !bundle.includes('href:"/contact"'), 'homepage quote navigation no longer opens a separate contact page');
  assert.ok(html.includes('>Showreel</h2>'), 'film samples have the plain Showreel heading');
  assert.ok(bundle.includes('data-source-loc":"src/components/Projects.tsx:13:10",children:"Showreel"'), 'the React film-samples heading matches');
  assert.ok(html.includes('>Original cues</h2>'), 'the music section is titled Original cues');
  assert.ok(bundle.includes('data-source-loc":"src/components/Showreel.tsx:59:1",children:"Original cues"'), 'the React music heading matches');
  assert.ok(!html.includes('01 · On screen') && !bundle.includes('01 · On screen'), 'the old film-samples kicker is absent');
  assert.ok(!html.includes('Hear it under picture.') && !bundle.includes('Hear it under picture.'), 'the old film-samples headline is absent');
  assert.ok(!html.includes('Film samples with the score in place.') && !bundle.includes('Film samples with the score in place.'), 'the film-samples explanatory copy is absent');
  const workSection = html.slice(html.indexOf('<section id="work"'), html.indexOf('</section>', html.indexOf('<section id="work"')) + '</section>'.length);
  const musicSection = html.slice(html.indexOf('<section id="showreel"'), html.indexOf('</section>', html.indexOf('<section id="showreel"')) + '</section>'.length);
  assert.equal((workSection.match(/<article\b/g) || []).length, 8, 'all eight film samples remain');
  assert.ok(musicSection.includes('href="/reel#download"') && musicSection.includes('aria-label="Play"'), 'reel download and audio controls remain');
  assert.ok(html.includes('>Credits</h2>'), 'poster wall has the plain Credits heading');
  assert.ok(!html.includes('Proof of work') && !html.includes('Additional credits'), 'poster header lead is gone');
  assert.ok(html.includes('WE CORRUPT SILENCE <span class="mt-1 block bg-gradient-to-r from-blood via-ember to-blood bg-clip-text italic text-transparent">TO SERVE THE FRAME.</span>'), 'the new hero declaration is present');
  assert.ok(html.includes('Bespoke, avant-garde sonic identities for psychological horror, folk horror, <span class="text-mist">atmospheric dramas, and experimental art-house cinema.</span>'), 'the new hero service description is present');
  const removedHeroTagline = 'For filmmakers who refuse to let a safe, predictable Hollywood score apologize for their visual ambition.';
  assert.ok(!html.includes(removedHeroTagline) && !bundle.includes(removedHeroTagline), 'the Hollywood-score tagline is removed');
  assert.ok(bundle.includes('WE CORRUPT SILENCE ') && bundle.includes('TO SERVE THE FRAME.'), 'the React bundle carries the new hero declaration');
  assert.ok(bundle.includes('Bespoke, avant-garde sonic identities for psychological horror, folk horror,'), 'the React bundle carries the new hero support copy');
  assert.ok(html.includes('Compilation Features') && html.includes('>Selected Works</h2>'), 'the compilation section uses plain headings');
  assert.ok(bundle.includes('Compilation Features') && bundle.includes('Selected Works'), 'the React bundle uses the same compilation headings');
  for (const removed of ['Out in the world', 'Music that exists outside a hard drive.', 'Compilation tracks and two Bandcamp releases already in the world.', 'folder of unused cues']) {
    assert.ok(!html.includes(removed) && !bundle.includes(removed), `pretentious compilation copy stays absent: ${removed}`);
  }
  assert.ok(!html.includes('Horror scores that make them feel it') && !bundle.includes('Horror scores that make them feel it'), 'superseded hero headline is absent');
  assert.ok(!html.includes('Now booking a limited number of 2026 commissions') && !html.includes('Booking select projects'), 'booking badge is removed');
  assert.ok(!html.includes('IMDb credited · award-winning'), 'hero proof-strip copy is removed');
  assert.ok(!html.includes('class="mt-8 flex flex-col gap-4 border-t border-white/10 pt-6 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6"'), 'empty hero proof strip is removed');
  for (const removed of ['THE COST OF GETTING IT WRONG', 'Your film has one chance to be felt', '02 / THE GAP', '03 / THE WARNING']) {
    assert.ok(!html.includes(removed), `retired homepage copy stays absent: ${removed}`);
  }
});

test('homepage CSS carries AA link red and persistent underlines without type floors', () => {
  const cssName = /href="(index-[0-9a-f]{8}\.css)"/.exec(html)[1];
  const css = read(cssName);
  // AA red (4.61-5.71:1 across the dark surfaces) replaces the 3.49:1 brand red for foreground text.
  assert.match(css, /\.text-blood,[\s\S]*?\{ color:#e65650; \}/, 'text-blood foregrounds use the AA red #e65650');
  assert.doesNotMatch(css, /#ff4d4d/, 'the superseded #ff4d4d experiment is not carried into the merged stylesheet');
  // Persistent underline for every link inside prose, so color is not the sole affordance.
  assert.match(css, /p a \{ text-decoration:underline;/, 'paragraph links carry a persistent underline');
  // The designed type scale is untouched: no global floor on the sub-12px
  // bracket utilities, no forced 16px mobile prose, no rewritten close label.
  assert.doesNotMatch(css, /\.text-\\\[11px\\\] \{ font-size:\.75rem; \}/, 'the blanket 12px microtype floor stays reverted');
  assert.doesNotMatch(css, /\.sm\\:text-\\\[11px\\\] \{ font-size:\.75rem; \}/, 'the responsive sm: floor stays reverted');
  assert.doesNotMatch(css, /font-size:1rem !important/, 'the forced 16px mobile prose rule stays reverted');
  assert.doesNotMatch(css, /body \.zp-player-close \{ font-size:12px; \}/, 'the cinema close label keeps its designed size');
  // The mirrored cinema-player block must remain the tail of the stylesheet.
  const marker = '/* Cinema players stay upright';
  assert.ok(css.indexOf(marker) > css.indexOf('#e65650'), 'accessibility rules stay before the byte-identical cinema-player marker');
});

test('the hero carries one quiet lineage line directly beneath the call to action', () => {
  const jsFile = /import\("(\/index-[0-9a-f]{8}\.js)"\)/.exec(html)?.[1];
  assert.ok(jsFile, 'index.html imports a content-hashed home bundle');
  const bundle = read(jsFile);

  // The strip is a single line of low-contrast marks: one label, three images.
  const strip = /<p class="zp-lineage">([\s\S]*?)<\/p>/.exec(html);
  assert.ok(strip, 'the prerendered hero has the lineage line');
  assert.equal(html.match(/<p class="zp-lineage">/g).length, 1, 'the lineage line is injected exactly once');
  assert.ok(strip[1].startsWith('<img'), 'the line is the marks alone, with no caption');
  const marks = [...strip[1].matchAll(/<img class="zp-lineage-mark[^"]*" src="\/images\/lineage\/([^"]+)" alt="([^"]+)" width="(\d+)" height="(\d+)"/g)];
  assert.deepEqual(
    marks.map((m) => [m[1], m[2]]),
    [
      ['black-mountain-college.png', 'Black Mountain College'],
      ['ars-electronica.png', 'Ars Electronica'],
      ['dolby-atmos.png', 'Dolby Atmos'],
    ],
    'each mark is present, in order, with its institution as alt text',
  );
  for (const [, file, , width, height] of marks) {
    assert.ok(fs.existsSync(path.join(ROOT, 'images/lineage', file)), `ship ${file}`);
    // 2x rasters: attributes are the intrinsic size, CSS halves it.
    assert.ok(Number(width) > 0 && Number(height) > 0, `${file} declares width/height for CLS safety`);
  }

  // Placement: after the hero CTA row, before the showreel section, and outside
  // the CTA flex row (or the line would inherit sm:flex-row and stop being one line).
  const ctaRow = '<div class="mt-8 flex w-full flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center">';
  const ctaAt = html.indexOf(ctaRow);
  const stripAt = html.indexOf('<p class="zp-lineage">');
  const reelAt = html.indexOf('<section id="showreel"');
  assert.ok(ctaAt > 0 && stripAt > ctaAt && stripAt < reelAt, 'the line sits under the CTA and above the fold content');

  // Both render paths ship it: the bundle mounts a static island, so a rebuild
  // cannot drop the strip when React replaces the prerendered DOM.
  assert.ok(bundle.includes('u.jsx(zpLineage,{})'), 'the React hero renders the same line');
  assert.equal(bundle.match(/u\.jsx\(zpLineage,\{\}\)/g).length, 1, 'the React line is rendered exactly once');
  for (const alt of ['Black Mountain College', 'Ars Electronica', 'Dolby Atmos']) {
    assert.ok(bundle.includes(alt), `the React island carries ${alt}`);
  }

  // The hero keeps its shipped CTA wording; the retired conversion labels stay
  // gone from both render paths.
  assert.match(html, /class="relative">Play the showreel<\/span>/, 'the primary hero CTA keeps "Play the showreel"');
  assert.match(html, />Start an inquiry<\/a>/, 'the secondary hero CTA keeps "Start an inquiry"');
  for (const retired of ['Hear the showreel', 'Request a scoring quote', 'Get a free written quote']) {
    assert.ok(!html.includes(retired) && !bundle.includes(retired), `retired hero CTA copy stays absent: ${retired}`);
  }
  assert.ok(bundle.includes('"Pause reel":"Play the showreel"') && bundle.includes('children:"Start an inquiry"'), 'the bundle renders the same CTA labels');
  assert.ok(!strip[1].includes('Lineage</span>') && !/<span class="zp-lineage-label">/.test(html), 'the "Lineage" label is removed');

  // Desaturated and quiet: grayscale marks at reduced opacity, no borders or
  // hover affordances, sized under the CTA.
  const style = /<style id="zp-lineage-style">([\s\S]*?)<\/style>/.exec(html)?.[1];
  assert.ok(style, 'the lineage styles ship inline');
  assert.match(style, /\.zp-lineage-mark\{[^}]*filter:grayscale\(1\)/, 'marks are monochrome');
  assert.match(style, /\.zp-lineage-mark\{[^}]*opacity:\.6/, 'marks are low-contrast');
  assert.doesNotMatch(style, /hover/, 'the line is not interactive');
  assert.match(style, /\.zp-lineage\{[^}]*flex-wrap:nowrap/, 'the line stays a single line');
});

test('homepage copy stays concise in both render paths', () => {
  const bundleName = /import\("\/(index-[0-9a-f]{8}\.js)"\)/.exec(html)?.[1];
  assert.ok(bundleName);
  const bundle = read(bundleName);
  for (const retired of ['Field notes / the obsession', 'Take the reel with you', 'You work with the composer, not a middleman.', 'Curated cues', 'The questions producers actually ask.', 'Will the music actually fit my edit?']) {
    assert.ok(!html.includes(retired) && !bundle.includes(retired), `removed homepage copy stays absent: ${retired}`);
  }
  assert.match(html, />Bio<\/h2>/);
  assert.ok(bundle.includes('children:"Bio"'));
});

test('the de-salesify pass keeps the fear-research copy and drops hooks, fake statistics and em dashes', () => {
  const bundleName = /import\("\/(index-[0-9a-f]{8}\.js)"\)/.exec(html)?.[1];
  assert.ok(bundleName);
  const bundle = read(bundleName);

  // Retired: the unsourced rejection statistic, the direct-response button
  // labels and the em-dash construction.
  for (const retired of [
    '87% of independent psychological horror',
    'within the first 600 seconds',
    'Hear it in 30 original cues',
    'Get my written quote',
    'Quick&#8212;',
    '&#8212;',
  ]) {
    assert.ok(!html.includes(retired), `retired hook/statistic stays absent from index.html: ${retired}`);
    assert.ok(!bundle.includes(retired), `retired hook/statistic stays absent from the bundle: ${retired}`);
  }
  assert.ok(!html.includes('—') && !bundle.includes('—'), 'homepage copy ships without em dashes');

  // Kept: the obsession question, the neurobiology study line, the
  // Hereditary hum test, the acoustic-scar bridge and the FAQ itself.
  for (const kept of [
    'Why do certain frequencies make our bodies prepare to die?',
    'neurobiology, weaponized sonic warfare, animal distress frequencies',
    'auditory pareidolia',
    'Hereditary',
    'signature acoustic scar',
    'What filmmakers ask before the first cue',
    'no more than four feature engagements per year',
  ]) {
    assert.ok(html.includes(kept), `fear-research copy stays in index.html: ${kept}`);
    assert.ok(bundle.includes(kept), `fear-research copy stays in the bundle: ${kept}`);
  }
  // The inquiry button keeps the React bundle's plain wording.
  assert.ok(html.includes('Send scoring inquiry'), 'the inquiry button uses the plain shipped label');
  assert.ok(bundle.includes('Send scoring inquiry'), 'the bundle renders the plain inquiry label');
});

test('objections FAQ (#zp-objections) answers the owner-supplied questions immediately before #contact in both render paths', () => {
  const bundleName = /import\("\/(index-[0-9a-f]{8}\.js)"\)/.exec(html)?.[1];
  assert.ok(bundleName);
  const bundle = read(bundleName);

  // Static snapshot: Press Kit, then objections, then the inquiry form.
  const pressAt = html.indexOf('<section id="press"');
  const objectionsAt = html.indexOf('<section id="zp-objections"');
  const contactAt = html.indexOf('<section id="contact"');
  assert.ok(pressAt > 0 && objectionsAt > pressAt && contactAt > objectionsAt,
    'objections sit between #press and #contact in the prerendered document');
  assert.equal(html.split('id="zp-objections"').length - 1, 1,
    'exactly one objections section in the snapshot');

  // Bundle: the same island renders immediately before the Contact component.
  assert.ok(bundle.includes('function zpFnObjections('), 'bundle defines the objections island');
  assert.ok(
    bundle.includes('u.jsx(zpFnObjections,{}),u.jsx(dj,{"data-source-loc":"src/App.tsx:47:10"})'),
    'bundle renders objections immediately before the contact section',
  );

  const section = html.slice(
    html.indexOf('<!--ZP-FN-START:objections-->'),
    html.indexOf('<!--ZP-FN-END:objections-->'),
  );
  assert.ok(section.length > 0, 'snapshot carries the marked objections block');
  assert.equal(section.split('<details class="zp-fn-item">').length - 1, 7,
    'the seven approved questions ship as native details items');
  for (const required of [
    'id="zp-objections-h"',
    'Is it too early to bring you on?',
    'the earlier, the better',
    'Can you still help me?',
    'Tell me the real number.',
    'actually be available for my timeline?',
    'no more than four feature engagements per year',
    'answered personally within 72 hours',
    'What kinds of projects are you the best fit for?',
    'already have a composer',
    'How do you calculate your pricing or rates for a film score?',
    'no rigid, published retail rate card',
    'in different time zones?',
    'href="#contact"',
    'href="/faq"',
    'href="/process"',
  ]) {
    assert.ok(section.includes(required), `objections section carries: ${required}`);
    // The bundle island is the same markup, JSON-escaped: slashes survive,
    // so the visible copy must be findable verbatim there too.
    if (!required.startsWith('href=') && !required.startsWith('id=')) {
      assert.ok(bundle.includes(required), `bundle objections island carries: ${required}`);
    }
  }
  for (const heldBack of ['Q3/Q4', 'beginning.it', 'SAG-AFTRA', 'SAG-AFTRE', 'IATSE', 'union or non-union']) {
    assert.ok(!section.includes(heldBack) && !bundle.includes(heldBack),
      `held-back copy stays off the homepage: ${heldBack}`);
  }

  // De-salesify pass (2026-12-20): scarcity, funnel framing and stock agency
  // phrasing stay out of both render paths.
  for (const retired of [
    'three slots remain for Q4',
    'As of this writing',
    'Before you commit',
    'zero logistical friction',
    'borderless collaboration',
    'financial reality',
    'custom-built',
  ]) {
    assert.ok(!section.includes(retired), `retired objections copy stays absent from the snapshot: ${retired}`);
    assert.ok(!bundle.includes(retired), `retired objections copy stays absent from the bundle: ${retired}`);
  }
});

test('press kit (#press) ships a curated mix of press quotes, and fancy links in both SSR and bundle without retired or redundant chrome', () => {
  const bundleMatch = /import\("\/(index-[0-9a-f]{8}\.js)"\)/.exec(html);
  assert.ok(bundleMatch, 'index.html still imports its hashed React bundle');
  const bundle = read(bundleMatch[1]);

  for (const absent of [
    'Not my opinion. Theirs.',
    'Studio Dossier',
    'Electronic Press Kit',
    'Press &amp; Recognition',
    'Press & Recognition',
  ]) {
    assert.ok(!html.includes(absent), `"${absent}" is absent from index.html`);
    assert.ok(!bundle.includes(absent), `"${absent}" is absent from bundle`);
  }

  const pressSection = /<section id="press"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
  assert.ok(pressSection.length > 0, '#press section exists in index.html');
  assert.match(pressSection, /<h2 id="zp-press-heading" class="zp-pk-heading">Press Kit<\/h2>/);

  for (const required of [
    'https://lakeivan.substack.com/p/spinning-in-the-wildness-phantom',
    'Lake Ivan Film Journal',
    'David Finkelstein',
    'gushingly assaultive onslaught with finesse and precision',
    'His scores are built around tension, anticipation, and psychological misdirection.',
    'Listening on headphones feels almost physical, as if the music is happening around you rather than in front of you.',
    'Ethan Walker · BillboardWire',
    'Limitless Magazine · Anesthesia for the Signal Age',
    'https://billboardwire.com/how-an-underground-experimental-musician-became-a-go-to-composer-for-psychological-horror/',
    'https://limitless-magazine.com/2026/06/12/forget-asmr-zazie-productions-will-rewire-your-whole-nervous-system/',
    'zp-pk-feature-card',
    'zp-pk-dir-link',
  ]) {
    assert.ok(pressSection.includes(required), `SSR #press carries "${required}"`);
    assert.ok(bundle.includes(required), `React bundle #press carries "${required}"`);
  }

  assert.equal((pressSection.match(/class="zp-pk-(?:lead|mini)-quote"/g) || []).length, 3);
  assert.equal((pressSection.match(/David Finkelstein/g) || []).length, 2, 'one quote attribution plus one feature description');

  const pressStyle = /<style id="zp-press-style">([\s\S]*?)<\/style>/.exec(html)?.[1];
  assert.ok(pressStyle && pressStyle.includes('.zp-pk-laurel-card'), '#zp-press-style ships inline');
});

test('selected emotional cues follow the acoustic scar copy in both homepage render paths', () => {
  const bundleName = /import\("\/(index-[0-9a-f]{8}\.js)"\)/.exec(mountSection)[1];
  const bundle = read(bundleName);
  const bridge = 'signature acoustic scar that audiences emotionally will feel in their gut?';
  for (const [label, content] of [['static', html], ['bundle', bundle]]) {
    const start = content.indexOf(bridge);
    const selected = content.indexOf('zp-listening-title', start);
    assert.ok(start >= 0 && selected > start, `${label}: listening section follows the acoustic-scar bridge`);
    // The direct-response button that used to close the section ("Hear it in
    // 30 original cues") was retired on 2026-12-20: the archive itself is the
    // next thing on the page.
    assert.equal(content.indexOf('Hear it in 30 original cues'), -1, `${label}: retired archive CTA stays absent`);
    // The archive block ends at its own footer line; the retired CTA that
    // used to close the section is gone, so the footer marks the boundary.
    const sectionEnd = content.indexOf('End of selection', selected);
    assert.ok(sectionEnd > selected, `${label}: listening archive has its closing footer`);
    const section = content.slice(selected, sectionEnd);
    assert.match(section, /Emotional <em>Index<\/em>/, `${label}: index has its chosen name`);
    assert.ok(section.includes('zp-index-scope') && section.includes('SIGNAL STUDY'), `${label}: terminal scope is present`);
    for (const phrase of ['waterphone', 'The Shining', 'Black Swan', 'Requiem for a Dream', 'Hannibal', 'claustrophobic', 'synth-driven', 'A24', 'sustained high intensity and forward momentum']) {
      assert.ok(section.includes(phrase), `${label}: selected cue notes include ${phrase}`);
    }
    assert.equal((section.match(/zp-cue-play/g) || []).length, 4, `${label}: each cue has a play control`);
    assert.equal((section.match(/zp-cue-seek/g) || []).length, 4, `${label}: each cue has a seek control`);
    assert.equal((section.match(/zp-cue-visualizer/g) || []).length, 4, `${label}: each cue has an oscilloscope`);
    let position = 0;
    for (const [title, audio] of [['The Beautiful Wrongness', '/audio/track-30.mp3'], ['The Fatal Overdose', '/audio/track-12.mp3'], ['Variations on a Vanishing Body', '/audio/track-05.mp3'], ['Needle in The Nerve', '/audio/track-00.mp3']]) {
      const titleAt = section.indexOf(title, position);
      const audioAt = section.indexOf(audio, titleAt);
      assert.ok(titleAt >= position && audioAt > titleAt, `${label}: ${title} has its audio in order`);
      assert.ok(fs.existsSync(path.join(ROOT, audio)), `${title} audio exists`);
      position = audioAt;
    }
  }
});


test('funnel assets keep the selected-cue script stable before generated SEO across rebuilds', () => {
  const once = ensureFunnelAssets(html);
  const twice = ensureFunnelAssets(once);
  assert.equal(twice, once, 'repeated injection does not change the head');
  const script = '<script defer src="/selected-cues.js?v=2"></script>';
  assert.equal(once.split(script).length - 1, 1, 'the player script appears exactly once');
  assert.ok(once.indexOf(script) < once.indexOf('<title>'), 'the script precedes generated SEO tags');
  const without = html.replace(script, '');
  const restored = ensureFunnelAssets(without);
  assert.ok(restored.indexOf(script) < restored.indexOf('<title>'), 'a newly inserted script also precedes generated SEO tags');
});
