import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateMotorBracketStl,
  generateTestCouponStl,
  parseStl,
} from './stl';

describe('stl parser & procedural bracket generator', () => {
  it('generates and parses binary STL for Motor Bracket Rev A and Rev B', () => {
    const revA = generateMotorBracketStl({ label: 'Rev A', boreDiameterMm: 5.0 });
    const parsedA = parseStl(revA);
    assert.equal(parsedA.format, 'binary');
    assert.ok(parsedA.triangleCount > 200);
    assert.equal(parsedA.bounds.sizeX, 42);
    assert.equal(parsedA.bounds.sizeY, 38);
    assert.equal(parsedA.bounds.sizeZ, 34);
    assert.ok(parsedA.estimatedVolumeCm3 > 5);

    const revB = generateMotorBracketStl({ label: 'Rev B', boreDiameterMm: 6.0 });
    const parsedB = parseStl(revB);
    assert.equal(parsedB.triangleCount, parsedA.triangleCount);
    // Larger bore removes a small amount of material volume
    assert.ok(parsedB.estimatedVolumeCm3 < parsedA.estimatedVolumeCm3);
  });

  it('parses ASCII STL triangles and computes exact bounding box', () => {
    const ascii = `solid tri
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 5 0
    endloop
  endfacet
endsolid tri`;
    const buf = new TextEncoder().encode(ascii).buffer;
    const parsed = parseStl(buf);
    assert.equal(parsed.format, 'ascii');
    assert.equal(parsed.triangleCount, 1);
    assert.equal(parsed.bounds.sizeX, 10);
    assert.equal(parsed.bounds.sizeY, 5);
    assert.equal(parsed.bounds.sizeZ, 0);
  });

  it('generates a compact tolerance calibration test coupon STL', () => {
    const coupon = parseStl(generateTestCouponStl(6.0));
    assert.equal(coupon.format, 'binary');
    assert.equal(coupon.bounds.sizeX, 18);
    assert.equal(coupon.bounds.sizeY, 18);
    assert.equal(coupon.bounds.sizeZ, 4);
  });
});
