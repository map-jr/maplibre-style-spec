# Additions of Map Jr. GL

This fork of the MapLibre style specification adds four things that styles for Map Jr. GL use. A style that has one of
the two keys of `metadata`, or `geometrySeed` on a vector source, is still valid for MapLibre GL JS, which ignores them. MapLibre GL JS reports an error
for an `image` expression with `params` (`"Expected two arguments."`), so a style that uses `params` works in Map Jr. GL
only.

| Addition | Belongs to | What it does |
|---|---|---|
| [`metadata["map-jr:images"]`](#metadatamap-jrimages) | the style | Gives the images of the style by name. |
| [`metadata["map-jr:ssr"]`](#metadatamap-jrssr) | a layer | Changes the layer for the server renderer. |
| [`params` of the `image` expression](#params-of-the-image-expression) | a layer property | Fills the slots of an SVG template image. |
| [`geometrySeed`](#geometryseed) | a vector source | Gives each polygon a number of its own, which a paint property reads. |

## `metadata["map-jr:images"]`

`map-jr:images` is a key of the `metadata` of the style. Its value is an object of images by name. An `icon-image` refers to an image
by that name.

Each value is one of these:

- an SVG document, as a string;
- the URL of an image, as a string;
- an object with such a string as `image`, and optional `width` and `height` in CSS pixels.

An image of `map-jr:images` wins over the sprite image of the same name. An SVG document with slots (`{{name}}`) is a
template, and the [`params` of the `image` expression](#params-of-the-image-expression) fill its slots.

Map Jr. GL leaves out an image and reports an error in these cases:

- the style has more than 500 images;
- the string of one image is longer than 200,000 characters;
- the value is not a string or an object with a string as `image`;
- an SVG document refers to another file (an `href` or a `url()` that is not `#...` or `data:`).

When the value of `map-jr:images` is not an object, Map Jr. GL uses none of the images and reports an error.

```json
{
  "version": 8,
  "metadata": {
    "map-jr:images": {
      "station": "<svg viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"8\" fill=\"#0b6e4f\"/></svg>",
      "station-large": {
        "image": "<svg viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"8\" fill=\"#0b6e4f\"/></svg>",
        "width": 30,
        "height": 30
      }
    }
  },
  "sources": {},
  "layers": []
}
```

## `metadata["map-jr:ssr"]`

`map-jr:ssr` is a key of the `metadata` of a layer. It changes the layer for the server renderer of Map Jr. GL. The map
in the browser ignores the key.

| Field | Type | Default | Description |
|---|---|---|---|
| `hidden` | `boolean` | `false` | Leaves the layer out of the server render. |
| `filter` | filter expression | | A filter that a feature must also pass. `["zoom"]` is the zoom of the render, as in a layer filter. |
| `minzoom` | `number` | the `minzoom` of the layer | Replaces the `minzoom` of the layer. |
| `maxzoom` | `number` | the `maxzoom` of the layer | Replaces the `maxzoom` of the layer. |
| `paint` | object | | Paint properties. Each replaces the property of the same name of the layer, and the others stay. |
| `layout` | object | | Layout properties. Each replaces the property of the same name of the layer, and the others stay. |
| `simplify` | `number` | `0.6` | Drops vertices that are closer together than this many pixels. |
| `minSize` | `number` | `0.8` | Drops features that are smaller than this many pixels. |

The tiles cut a line into many short pieces, and `minSize` tests each piece on its own. A large `minSize` on a line
layer leaves gaps in the lines.

```json
{
  "version": 8,
  "sources": {
    "openmaptiles": {"type": "vector", "url": "https://tiles.openfreemap.org/planet"}
  },
  "layers": [
    {
      "id": "building",
      "type": "fill",
      "source": "openmaptiles",
      "source-layer": "building",
      "metadata": {"map-jr:ssr": {"hidden": true}}
    }
  ]
}
```

## `params` of the `image` expression

`params` is an option of the `image` expression, in a property of a layer such as `icon-image`. It gives a value for
each slot of an SVG template image, by slot name. Each value is an expression, so each feature can fill a slot from its
properties. The template is an image with slots (`{{color}}`), from `metadata["map-jr:images"]` of the style or added
by the application.

The third argument of `image` is an object, and `params` is its only key. The value of `params` is an object of
expressions by slot name. The validator of this fork reports an error for any other form. MapLibre GL JS accepts no
third argument and reports the error `Expected two arguments.` for the expression.

```json
{
  "version": 8,
  "metadata": {
    "map-jr:images": {
      "pin": "<svg viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"8\" fill=\"{{color}}\"/></svg>"
    }
  },
  "sources": {
    "places": {
      "type": "geojson",
      "data": {
        "type": "Feature",
        "properties": {"color": "#0b6e4f"},
        "geometry": {"type": "Point", "coordinates": [-74.006, 40.7128]}
      }
    }
  },
  "layers": [
    {
      "id": "places",
      "type": "symbol",
      "source": "places",
      "layout": {"icon-image": ["image", "pin", {"params": {"color": ["get", "color"]}}]}
    }
  ]
}
```

## `geometrySeed`

`geometrySeed` is an option of a `vector` source. It gives each polygon of the source a whole number of its own, the
seed, as a feature property. A style reads the seed to draw the polygons of one feature in different colors, for example
where the tiles merge many buildings into one feature.

| Value | Result |
|---|---|
| `true` | Each polygon has the seed as the property `$seed`. |
| A name, such as `"tone"` | Each polygon has the seed as the property of that name. |
| `false` or not set | The polygons have no seed. This is the default. |

The seed is a whole number from 0 to 4294967295. The data-driven paint properties of a `fill` or `fill-extrusion` layer
read it. In a filter, in a layout property and in a layer of another type, the property has no value.

The validator of this fork reports an error for a value that is not a boolean or a name. On a `geojson` source it
reports an unknown property, as MapLibre GL JS does. MapLibre GL JS accepts the option on a `vector` source and does
not read it. With
`["coalesce", ["get", "$seed"], ["id"], 0]`, as below, the same style draws there by the id of the feature.

```json
{
  "version": 8,
  "sources": {
    "openmaptiles": {
      "type": "vector",
      "url": "https://tiles.openfreemap.org/planet",
      "geometrySeed": true
    }
  },
  "layers": [
    {
      "id": "building",
      "type": "fill",
      "source": "openmaptiles",
      "source-layer": "building",
      "paint": {
        "fill-color": [
          "match",
          ["%", ["coalesce", ["get", "$seed"], ["id"], 0], 4],
          0, "#e9dcc9",
          1, "#d9c7ab",
          2, "#f1e8da",
          "#cdb895"
        ]
      }
    }
  ]
}
```
