import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

function page(path) { return fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'); }
function graph(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((match) => JSON.parse(match[1]));
}

test('production content and poster metadata are available without JavaScript', () => {
  const html = page('work/unseen.html');
  assert.match(html, /<meta name="color-scheme" content="dark"/);
  assert.match(html, /IMDb identifies Steve Merlo as composer/);
  const movie = graph(html).find((node) => node['@type'] === 'Movie');
  assert.equal(movie.image['@type'], 'ImageObject');
  assert.match(movie.image.contentUrl, /\/images\/posters\/unseen-640\.jpg$/);
  assert.deepEqual(movie.musicBy, [{ '@type': 'Person', name: 'Steve Merlo' }]);
  assert.doesNotMatch(JSON.stringify(movie.musicBy), /Zazie/);
});

test('verified composer credits connect to the shared person entity', () => {
  const html = page('work/peregrinus.html');
  const series = graph(html).find((node) => node['@type'] === 'TVSeries');
  assert.ok(series.musicBy.some((person) => person['@id'] === 'https://horror.zazieproductions.com/#person'));
  assert.match(page('index.html'), /<meta name="color-scheme" content="dark"/);
});


test('matched work and release pages expose their Wikidata item and sameAs', () => {
  const cases = [
    ['work/phantom-requiem.html', '#work', 'Q143134113'],
    ['store/vermiform.html', '#product', 'Q143134255'],
    ['store/spectral-ode-to-synesthesia.html', '#product', 'Q143134261'],
  ];
  for (const [file, fragment, qid] of cases) {
    const html = page(file);
    const url = `https://www.wikidata.org/wiki/${qid}`;
    const node = graph(html).find((item) => typeof item['@id'] === 'string' && item['@id'].endsWith(fragment));
    assert.ok(node, `${file}: missing ${fragment} node`);
    assert.equal(node.sameAs, url, `${file}: JSON-LD sameAs does not point to ${qid}`);
    assert.ok(html.includes(`<a href="${url}" target="_blank" rel="noopener noreferrer">${qid} on Wikidata</a>`),
      `${file}: visible Wikidata link is missing`);
  }
  const unmatched = graph(page('store/constrained-capacity.html'))
    .find((item) => typeof item['@id'] === 'string' && item['@id'].endsWith('#product'));
  assert.equal(unmatched.sameAs, undefined, 'release without a matching Wikidata item must not get a guessed sameAs');
});
