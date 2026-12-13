import {ValidationError} from '../error/validation_error';
import {unbundle} from '../util/unbundle_jsonlint';
import {validateObject} from './validate_object';
import {validateEnum} from './validate_enum';
import {validateExpression} from './validate_expression';
import {validateString} from './validate_string';
import {getType} from '../util/get_type';
import {validateRasterDEMSource} from './validate_raster_dem_source';

const objectElementValidators = {
    promoteId: validatePromoteId
};
// (Only a vector source has `geometrySeed`: on another source it stays an unknown property.)
const vectorElementValidators = {
    ...objectElementValidators,
    geometrySeed: validateGeometrySeed
};

export function validateSource(options) {
    const value = options.value;
    const key = options.key;
    const styleSpec = options.styleSpec;
    const style = options.style;
    const validateSpec = options.validateSpec;

    if (getType(value) !== 'object') {
        return [new ValidationError(key, value, `object expected, ${getType(value)} found`)];
    }

    if (!value.type) {
        return [new ValidationError(key, value, '"type" is required')];
    }

    const type = unbundle(value.type);
    let errors;

    switch (type) {
        case 'vector':
        case 'raster':
            errors = validateObject({
                key,
                value,
                valueSpec: styleSpec[`source_${type.replace('-', '_')}`],
                style: options.style,
                styleSpec,
                objectElementValidators:
                    type === 'vector' ? vectorElementValidators : objectElementValidators,
                validateSpec
            });
            return errors;
        case 'raster-dem':
            errors = validateRasterDEMSource({
                sourceName: key,
                value,
                style: options.style,
                styleSpec,
                validateSpec
            });
            return errors;

        case 'geojson':
            errors = validateObject({
                key,
                value,
                valueSpec: styleSpec.source_geojson,
                style,
                styleSpec,
                validateSpec,
                objectElementValidators
            });
            if (value.cluster && value.clusterProperties !== undefined) {
                if (getType(value.clusterProperties) !== 'object') {
                    errors.push(
                        new ValidationError(
                            `${key}.clusterProperties`,
                            value.clusterProperties,
                            `object expected, ${getType(value.clusterProperties)} found`
                        )
                    );
                    return errors;
                }
                for (const prop in value.clusterProperties) {
                    const clusterProperty = value.clusterProperties[prop];
                    if (getType(clusterProperty) !== 'array') {
                        errors.push(
                            new ValidationError(
                                `${key}.${prop}`,
                                clusterProperty,
                                `array expected, ${getType(clusterProperty)} found`
                            )
                        );
                        continue;
                    }
                    const [operator, mapExpr] = clusterProperty;
                    const reduceExpr =
                        typeof operator === 'string'
                            ? [operator, ['accumulated'], ['get', prop]]
                            : operator;

                    errors.push(
                        ...validateExpression({
                            key: `${key}.${prop}.map`,
                            value: mapExpr,
                            validateSpec,
                            expressionContext: 'cluster-map'
                        })
                    );
                    errors.push(
                        ...validateExpression({
                            key: `${key}.${prop}.reduce`,
                            value: reduceExpr,
                            validateSpec,
                            expressionContext: 'cluster-reduce'
                        })
                    );
                }
            }
            return errors;

        case 'video':
            return validateObject({
                key,
                value,
                valueSpec: styleSpec.source_video,
                style,
                validateSpec,
                styleSpec
            });

        case 'image':
            return validateObject({
                key,
                value,
                valueSpec: styleSpec.source_image,
                style,
                validateSpec,
                styleSpec
            });

        case 'contour':
            return validateContourSource({key, value, style, styleSpec, validateSpec});

        case 'canvas':
            return [
                new ValidationError(
                    key,
                    null,
                    'Please use runtime APIs to add canvas sources, rather than including them in stylesheets.',
                    'source.canvas'
                )
            ];

        default:
            return validateEnum({
                key: `${key}.type`,
                value: value.type,
                valueSpec: {
                    values: ['vector', 'raster', 'raster-dem', 'geojson', 'video', 'image']
                },
                style,
                validateSpec,
                styleSpec
            });
    }
}

function validatePromoteId({key, value}) {
    if (getType(value) === 'string') {
        return validateString({key, value});
    } else {
        const errors = [];
        for (const prop in value) {
            errors.push(...validateString({key: `${key}.${prop}`, value: value[prop]}));
        }
        return errors;
    }
}

function validateGeometrySeed({key, value}) {
    const type = getType(value);
    if (type === 'boolean' || (type === 'string' && unbundle(value) !== '')) return [];
    return [
        new ValidationError(
            key,
            value,
            `boolean or name of a property expected, ${type === 'string' ? 'empty string' : type} found`
        )
    ];
}

// (A `contour` source is an addition of Map Jr. GL: see docs/map-jr.md.)
function validateContourSource({key, value, style, styleSpec, validateSpec}) {
    const errors = validateObject({
        key,
        value,
        valueSpec: styleSpec.source_contour,
        style,
        styleSpec,
        validateSpec,
        objectElementValidators: {thresholds: validateContourThresholds}
    });
    const dem = unbundle(value.source);
    if (typeof dem === 'string' && style?.sources) {
        const source = style.sources[dem];
        if (!source) {
            errors.push(
                new ValidationError(`${key}.source`, value.source, `source "${dem}" not found`)
            );
        } else if (unbundle(source.type) !== 'raster-dem') {
            errors.push(
                new ValidationError(
                    `${key}.source`,
                    value.source,
                    `source "${dem}" must be a raster-dem source, ${unbundle(source.type)} found`
                )
            );
        }
    }
    return errors;
}

function validateContourThresholds({key, value}) {
    const type = getType(value);
    if (type !== 'object')
        return [new ValidationError(key, value, `object expected, ${type} found`)];
    const errors = [];
    for (const zoom in value) {
        const intervals = value[zoom];
        if (zoom.trim() === '' || !Number.isFinite(Number(zoom)) || Number(zoom) < 0) {
            errors.push(
                new ValidationError(
                    `${key}.${zoom}`,
                    intervals,
                    'the key must be a zoom level of 0 or more'
                )
            );
        } else if (
            getType(intervals) !== 'array' ||
            intervals.length !== 2 ||
            !intervals.every((n) => typeof n === 'number' && n > 0)
        ) {
            errors.push(
                new ValidationError(
                    `${key}.${zoom}`,
                    intervals,
                    'two positive numbers expected: the interval between lines and between major lines'
                )
            );
        }
    }
    return errors;
}
