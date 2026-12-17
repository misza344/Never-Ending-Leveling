/* Rendering migration: these inputs are the unchanged work from the previous release. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readdirSync,readFileSync}=require('node:fs');
const path=require('node:path');
const dist=path.resolve(__dirname,'../dist');

const prior={
  'prolog-manga-01.webp':'8b9d4139b5524a80ae654d2a22d50b41edac7fb8c15046eb5d061dbc5b97ac8d',
  'prolog-manga-02.webp':'645381e3a3c8a60abd8c28a111c10db5c87a04e3b8e2d02d6e6a592a43f4e600',
};
for(const [file,sha] of Object.entries(prior)){
  test(`V1 manga page ${file} is unchanged by the art migration`,()=>{
    const bytes=readFileSync(path.join(dist,'assets',file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,
      'The original manga is to remain bit-for-bit unchanged, not resized or recolored');
  });
}
test('Pixel release never ships or requests a legacy painted backdrop/atlas',()=>{
  const legacy=/\b(?:galeria|wedrowcy|prolog-0[12])\.(?:png|webp|jpe?g)\b/i;
  const assets=readdirSync(path.join(dist,'assets'));
  assert.deepEqual(assets.filter(n=>legacy.test(n)),[],
    'Old artwork must live only in source/archive, outside dist');
  for(const entry of readdirSync(dist).filter(n=>/\.(?:js|html|css)$/.test(n))){
    assert.doesNotMatch(readFileSync(path.join(dist,entry),'utf8'),legacy,
      `${entry} still points at legacy graphics`);
  }
});
