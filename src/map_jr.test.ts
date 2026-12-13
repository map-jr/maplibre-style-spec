// The additions of Map Jr. GL to the specification (docs/map-jr.md).
import {validateStyleMin} from './validate_style.min';
import {describe, test, expect} from 'vitest';

const style = (extra: object) => ({version: 8, sources: {}, layers: [], ...extra}) as any;
const messages = (extra: object) => validateStyleMin(style(extra)).map((e) => e.message);
const dem = {type: 'raster-dem', url: 'https://example.com/terrain.json'};
const lineLayer = (paint: object) => ({
    sources: {lines: {type: 'geojson', data: {type: 'FeatureCollection', features: []}}},
    layers: [{id: 'line', type: 'line', source: 'lines', paint}]
});

describe('line-dash-offset', () => {
    test('accepts a number and a zoom expression', () => {
        expect(messages(lineLayer({'line-dash-offset': -2.5}))).toEqual([]);
        expect(
            messages(
                lineLayer({'line-dash-offset': ['interpolate', ['linear'], ['zoom'], 10, 0, 16, 7]})
            )
        ).toEqual([]);
    });

    test('rejects a string and a value that reads the feature', () => {
        expect(messages(lineLayer({'line-dash-offset': '2'}))).toEqual([
            'layers[0].paint.line-dash-offset: number expected, string found'
        ]);
        expect(messages(lineLayer({'line-dash-offset': ['get', 'offset']}))[0]).toContain(
            'data expressions not supported'
        );
    });
});

describe('space-color, star-intensity and milky-way-intensity of sky', () => {
    test('accepts a color and numbers from 0 to 1', () => {
        expect(
            messages({
                sky: {'space-color': '#000010', 'star-intensity': 0.6, 'milky-way-intensity': 0}
            })
        ).toEqual([]);
    });

    test('rejects a number above 1 and a value that is not a color', () => {
        expect(messages({sky: {'star-intensity': 2, 'space-color': 3}})).toEqual([
            'star-intensity: 2 is greater than the maximum value 1',
            'space-color: color expected, number found'
        ]);
    });
});

describe('projection', () => {
    test('accepts the projections of Map Jr. GL with center and parallels', () => {
        expect(messages({projection: {type: 'equal-earth'}})).toEqual([]);
        expect(
            messages({projection: {type: 'albers', center: [-96, 37.5], parallels: [29.5, 45.5]}})
        ).toEqual([]);
    });

    test('rejects a center that is not two numbers', () => {
        expect(messages({projection: {type: 'albers', center: [-96, 37.5, 0]}})).toEqual([
            'center: array length 2 expected, length 3 found'
        ]);
    });
});

describe('contour source', () => {
    const contour = (options: object) => ({
        sources: {terrain: dem, contours: {type: 'contour', source: 'terrain', ...options}}
    });

    test('accepts the options of a contour source', () => {
        expect(
            messages(
                contour({
                    thresholds: {11: [200, 1000], 12.5: [100, 500]},
                    multiplier: 3.28084,
                    overzoom: 2,
                    maxzoom: 14,
                    contourLayer: 'contours',
                    elevationKey: 'ele',
                    levelKey: 'level'
                })
            )
        ).toEqual([]);
    });

    test('rejects thresholds that are not two positive numbers for each zoom level', () => {
        expect(messages(contour({thresholds: {11: [200], x: [1, 2], 12: [0, 10]}}))).toEqual([
            'sources.contours.thresholds.11: two positive numbers expected: the interval between lines and between major lines',
            'sources.contours.thresholds.12: two positive numbers expected: the interval between lines and between major lines',
            'sources.contours.thresholds.x: the key must be a zoom level of 0 or more'
        ]);
        expect(messages(contour({thresholds: [1, 2]}))).toEqual([
            'sources.contours.thresholds: object expected, array found'
        ]);
    });

    test('rejects a source that is missing, not a raster-dem source, or an unknown option', () => {
        expect(messages({sources: {contours: {type: 'contour', thresholds: {}}}})).toEqual([
            'sources.contours: missing required property "source"'
        ]);
        expect(messages({sources: {contours: {type: 'contour', source: 'terrain'}}})).toEqual([
            'sources.contours.source: source "terrain" not found'
        ]);
        expect(
            messages({
                sources: {
                    terrain: {type: 'vector', url: 'https://example.com/t.json'},
                    contours: {type: 'contour', source: 'terrain'}
                }
            })
        ).toEqual([
            'sources.contours.source: source "terrain" must be a raster-dem source, vector found'
        ]);
        expect(messages(contour({interval: 10}))).toEqual([
            'sources.contours: unknown property "interval"'
        ]);
    });
});
