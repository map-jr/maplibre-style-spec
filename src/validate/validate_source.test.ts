import {validate} from './validate';
import v8 from '../reference/v8.json' with {type: 'json'};
import {validateSource} from './validate_source';
import {describe, test, expect} from 'vitest';

describe('Validate source', () => {
    test.each([
        [null, 'null'],
        [1, 'number'],
        ['a', 'string'],
        [[], 'array']
    ])('Should return an error if the source is %j', (value, type) => {
        const errors = validateSource({key: 'source', value, style: {}});
        expect(errors).toEqual([
            {message: `source: object expected, ${type} found`, severity: 'error'}
        ]);
    });
});

const errorsOf = (source: unknown) =>
    validateSource({key: 'sources.tiles', value: source, styleSpec: v8, style: {} as any, validateSpec: validate});
const vector = (geometrySeed: unknown) => ({
    type: 'vector',
    url: 'https://example.com/tiles.json',
    geometrySeed
});

describe('Validate geometrySeed of a vector source', () => {
    test('Should pass for a boolean and for the name of a property', () => {
        for (const value of [true, false, '$seed', 'tone']) {
            expect(errorsOf(vector(value))).toHaveLength(0);
        }
    });

    test('Should return an error for a value that is not a boolean or a name', () => {
        for (const [value, found] of [
            [3, 'number'],
            [{building: 'tone'}, 'object'],
            [['tone'], 'array'],
            ['', 'empty string'],
            [null, 'null']
        ] as const) {
            const errors = errorsOf(vector(value));
            expect(errors).toHaveLength(1);
            expect(errors[0].message).toBe(
                `sources.tiles.geometrySeed: boolean or name of a property expected, ${found} found`
            );
        }
    });

    test('Should return an error on a geojson source, which takes no other properties', () => {
        const errors = errorsOf({
            type: 'geojson',
            data: {type: 'FeatureCollection', features: []},
            geometrySeed: true
        });
        expect(errors).toHaveLength(1);
        expect(errors[0].message).toContain('unknown property "geometrySeed"');
    });

    test('Should not check the value on a raster source, which takes other properties', () => {
        expect(errorsOf({type: 'raster', url: 'https://example.com/tiles.json', geometrySeed: 3})).toHaveLength(0);
    });
});
