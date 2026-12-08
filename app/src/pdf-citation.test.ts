import assert from "node:assert/strict";
import test from "node:test";
import { matchesPdfCitationText, pdfCitation } from "./pdf-citation";
const basis = { resource:"weftext-resource://library/resource",revision:"original",pageIndex:11,label:"报告，第12页" };
test("PDF evidence preserves the source version, page, excerpt and chosen UTF-16 range", () => {
    const result = pdfCitation({...basis,textRange:{from:4,to:10},excerpt:"字]#show"});
    assert.ok(result.includes('page=12&rev=original&text=4,10'));
    assert.ok(result.includes('字\\]\\#show'));
});
test("scan evidence writes unrotated coordinates and never invents text", () => {
    assert.equal(pdfCitation({...basis,rectangle:{x:1,y:2,rectWidth:30,rectHeight:40}}),
        '#link("weftext-resource://library/resource#page=12&rev=original&rect=1,2,30,40")[报告，第12页]');
});
test("filtering uses the exact qualified PDF page and text range, independent of excerpt text", () => {
    const textRange = {from:4,to:9};
    assert.equal(matchesPdfCitationText({pageIndex:0,textRange}, 0, textRange), true);
    assert.equal(matchesPdfCitationText({pageIndex:0,textRange:{from:10,to:15}}, 0, textRange), false);
    assert.equal(matchesPdfCitationText({pageIndex:1,textRange}, 0, textRange), false);
    assert.equal(matchesPdfCitationText({pageIndex:0}, 0, textRange), false);
    assert.equal(matchesPdfCitationText(null, 0, textRange), false);
});
