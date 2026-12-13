# Additions of Map Jr. GL

This fork of the MapLibre style specification adds what styles for [Map Jr. GL](https://github.com/map-jr/map-jr-gl)
read beyond the specification of MapLibre. The validator of this fork accepts each addition and reports an error for a
wrong value of it.

| Addition | Belongs to | What it does | MapLibre GL JS |
|---|---|---|---|
| [`metadata["map-jr:images"]`](#metadatamap-jrimages) | the style | Gives the images of the style by name. | Ignores it. |
| [`metadata["map-jr:ssr"]`](#metadatamap-jrssr) | a layer, or the style | Changes a layer, or sets defaults for all layers, for the server renderer. | Ignores it. |
| [`params` of the `image` expression](#params-of-the-image-expression) | a layer property | Fills the slots of an SVG template image. | Reports the error `Expected two arguments.` |
| [`geometrySeed`](#geometryseed) | a `vector` source | Gives each polygon, line and point a number of its own, which a layer reads. | Accepts it and does not read it. |
| [`contour` source](#contour-source) | a source | Makes contour lines from a `raster-dem` source. | Reports an error for the source type. |
| [`line-dash-offset`](#line-dash-offset) | a `line` layer | Moves the dashes along the line. | Reports an unknown property and rejects the style. |
| [`space-color`, `star-intensity`, `milky-way-intensity`](#space-color-star-intensity-and-milky-way-intensity) | `sky` | Draw space, the stars and the Milky Way around the globe and above the horizon. | Reports unknown properties. |
| [More projections](#projections) | `projection` | Adds the names `equal-earth`, `equirectangular`, `albers` and `lambert-conformal-conic`, and the fields `center` and `parallels`. | Draws Mercator for these names, and reports `center` and `parallels` as unknown properties. |

A style that uses only the two keys of `metadata` or `geometrySeed` is still valid for MapLibre GL JS. A style that
uses one of the other additions works in Map Jr. GL only.

Map Jr. GL also reads one property of the specification with another default: see
[The default of `sparse`](#the-default-of-sparse).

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
| `filter` | filter expression | | A filter that a feature must also pass. `["zoom"]` is the zoom of the render, rounded down to a whole number. |
| `minzoom` | `number` | the `minzoom` of the layer | Replaces the `minzoom` of the layer. |
| `maxzoom` | `number` | the `maxzoom` of the layer | Replaces the `maxzoom` of the layer. |
| `paint` | object | | Paint properties. Each replaces the property of the same name of the layer, and the others stay. |
| `layout` | object | | Layout properties. Each replaces the property of the same name of the layer, and the others stay. |
| `simplify` | `number` | `0.6`, and `1` on a `hillshade` or `color-relief` layer | Drops vertices that are closer together than this many pixels. On a `hillshade` or `color-relief` layer, it is the size of a computed pixel. |
| `minSize` | `number` | `0.8` | Drops features that are smaller than this many pixels. |
| `precision` | `number` | | The step in pixels to which the points of the fills and lines of the layer are rounded, from 0.01 to 10. |

The tiles cut a line into many short pieces, and `minSize` tests each piece on its own. A large `minSize` on a line
layer leaves gaps in the lines.

`map-jr:ssr` at the root of the style, in the `metadata` of the style, sets defaults of the server render for all
layers of the style.

| Field | Type | Description |
|---|---|---|
| `precision` | `number` | The step in pixels of the points of fills and lines, from 0.01 to 10, for each layer that sets no `precision`. |
| `simplify` | `number` | The `simplify` of each `fill`, `fill-extrusion` and `line` layer that sets none. |
| `minSize` | `number` | The `minSize` of each `fill`, `fill-extrusion` and `line` layer that sets none. |
| `tileZoomOffset` | `number` | A whole number of 0 or more. The render loads vector tiles that many zoom levels lower. |

A value of `map-jr:ssr` of a layer comes before the value at the root of the style. Map Jr. GL ignores a `precision`
outside 0.01 to 10 with a warning.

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

```json
{
  "version": 8,
  "metadata": {"map-jr:ssr": {"precision": 2, "tileZoomOffset": 1}},
  "sources": {},
  "layers": []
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

`geometrySeed` is an option of a `vector` source. It gives each polygon, line and point of a feature a whole number of
its own, the seed, as a feature property. A layer reads the seed to draw the parts of one feature in different colors
or sizes, for example where the tiles merge many buildings into one feature, or where one `MultiPoint` feature holds
the dots of a dot-density map.

| Value | Result |
|---|---|
| `true` | Each polygon, line and point has the seed as the property `$seed`. |
| A name, such as `"tone"` | Each polygon, line and point has the seed as the property of that name. |
| `false` or not set | The features have no seed. This is the default. |

The seed is a whole number from 0 to 4294967295. These properties read it:

| Layer type | Properties |
|---|---|
| `fill`, `fill-extrusion`, `line`, `circle`, `heatmap` | The data-driven paint properties. |
| `symbol` | The data-driven layout and paint properties. |

A filter, and a layout property of the other layer types, read the whole feature, which has no seed.

The validator of this fork reports an error for a value that is not a boolean or a name. On a `geojson` source it
reports an unknown property, as MapLibre GL JS does. MapLibre GL JS accepts the option on a `vector` source and does
not read it. With `["coalesce", ["get", "$seed"], ["id"], 0]`, as below, the same style draws there by the id of the
feature.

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

## `contour` source

A source of the type `contour` makes vector tiles with contour lines from the `raster-dem` source that `source` names.
A `line` layer draws the lines, and a `symbol` layer can label them. Each line has the property `ele`, its height, and
the property `level`, which is `1` for a major line and `0` for another line.

| Option | Type | Default | Description |
|---|---|---|---|
| `source` | `string` | | Required. The id of a `raster-dem` source of the style. |
| `thresholds` | object | | The intervals for each zoom level. Without it, the source has no lines, and Map Jr. GL warns once. |
| `multiplier` | `number` | `1` | The number by which each height is multiplied. `3.28084` gives the heights in feet. |
| `overzoom` | `number` | `1` | How many zoom levels the elevation tiles are below the contour tiles. `2` gives smoother, less exact lines from fewer requests. |
| `maxzoom` | `number` | `15` | The most detailed zoom level of the contour tiles. |
| `contourLayer` | `string` | `"contours"` | The name of the layer of the contour tiles, which `source-layer` names. |
| `elevationKey` | `string` | `"ele"` | The name of the property that has the height of a line. |
| `levelKey` | `string` | `"level"` | The name of the property that is `1` for a major line. |

Each key of `thresholds` is a zoom level, and its value is two positive numbers in the unit of the heights. The first
is the interval between lines, and the second is the interval between major lines. An entry applies from its zoom level
up to the zoom level of the next entry. Below the lowest zoom level of `thresholds`, the source has no lines.

The validator of this fork reports an error when `source` names no source of the style or a source that is not
`raster-dem`, and for a value of `thresholds` that is not two positive numbers. MapLibre GL JS does not have this source
type and needs a plugin for contour lines.

```json
{
  "version": 8,
  "sources": {
    "terrain": {
      "type": "raster-dem",
      "tiles": ["https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png"],
      "encoding": "terrarium",
      "maxzoom": 15
    },
    "contours": {
      "type": "contour",
      "source": "terrain",
      "multiplier": 3.28084,
      "thresholds": {"11": [200, 1000], "12": [100, 500], "14": [50, 200]}
    }
  },
  "layers": [
    {
      "id": "contour-lines",
      "type": "line",
      "source": "contours",
      "source-layer": "contours",
      "paint": {"line-color": "#8a6f55", "line-width": ["match", ["get", "level"], 1, 1.2, 0.5]}
    }
  ]
}
```

## `line-dash-offset`

`line-dash-offset` is a paint property of a `line` layer. It moves the dashes of `line-dasharray`, and the image of
`line-pattern`, along the line.

| Type | Default | Unit | Transition |
|---|---|---|---|
| `number` | `0` | line widths, the unit of `line-dasharray` | yes |

- A value that grows moves the dashes toward the end of the line, in the order of its coordinates. In SVG and in the
  canvas 2D API, a positive dash offset moves the dashes toward the start of the path, which is the other direction.
- The value is the same for the whole layer. An expression can read the zoom and global state, and the validator of
  this fork reports an error for an expression that reads the feature.
- MapLibre GL JS reports `line-dash-offset` as an unknown property and rejects the style.

```json
{
  "id": "route",
  "type": "line",
  "source": "route",
  "paint": {"line-dasharray": [3, 4], "line-dash-offset": 3.5}
}
```

## `space-color`, `star-intensity` and `milky-way-intensity`

Three properties of `sky` fill the space around the globe and, in Mercator, the sky above the horizon. `space-color`
and `star-intensity` follow the properties of the same names of `fog` in the Mapbox style specification.

| Property | Type | Default | What it does |
|---|---|---|---|
| `space-color` | color | `"rgba(0, 0, 0, 0)"` | The color of the space around the sphere, and in Mercator above the horizon. The default leaves the space transparent. |
| `star-intensity` | number, 0 to 1 | `0` | The brightness of the stars. At `0` there are no stars. |
| `milky-way-intensity` | number, 0 to 1 | half of `star-intensity` | The brightness of the Milky Way. At `0` there is none. |

The values can be zoom expressions and expressions with global state. A change takes effect at once, with no
transition. The three properties have no effect in the flat projections `equal-earth`, `equirectangular`, `albers` and
`lambert-conformal-conic`. MapLibre GL JS reports them as unknown properties.

```json
{
  "version": 8,
  "projection": {"type": "globe"},
  "sky": {"space-color": "#000010", "star-intensity": 0.6, "atmosphere-blend": 0.8},
  "sources": {},
  "layers": []
}
```

## Projections

Map Jr. GL reads four more names as the `type` of `projection`. Each draws the Mercator tiles of the sources in that
projection, and the map turns into Mercator between zoom 4 and 8.

| `type` | The map draws |
|---|---|
| `equal-earth` | The world in the Equal Earth projection. |
| `equirectangular` | The world with longitude as x and latitude as y. |
| `albers` | The world in the Albers equal-area conic projection. |
| `lambert-conformal-conic` | The hemisphere of the standard parallels in the Lambert conformal conic projection. |

A style changes the range of zoom levels with an expression, for example
`["interpolate", ["linear"], ["zoom"], 3, "equal-earth", 6, "mercator"]`.

`albers` and `lambert-conformal-conic` read two more fields of `projection`:

| Field | Type | Default | Meaning |
|---|---|---|---|
| `center` | `[number, number]` | `[-96, 37.5]` in `albers`, `[0, 30]` in `lambert-conformal-conic` | The longitude and the latitude of the origin, in degrees. The longitude is the central meridian. |
| `parallels` | `[number, number]` | `[29.5, 45.5]` in `albers`, `[30, 30]` in `lambert-conformal-conic` | The two standard parallels, in degrees. Two equal values give a cone with one standard parallel. |

The validator of the specification accepts any name as the `type`, so it does not check these names. MapLibre GL JS
draws Mercator for them and reports `center` and `parallels` as unknown properties.

```json
{
  "version": 8,
  "projection": {"type": "albers", "center": [-96, 37.5], "parallels": [29.5, 45.5]},
  "sources": {},
  "layers": []
}
```

## The default of `sparse`

`sparse` of a `vector` source is a property of the MapLibre style specification, with the default `false`. Map Jr. GL
treats a vector source as sparse unless the style or its TileJSON sets `sparse: false`. A tile that the server answers
with 404 then draws the nearest ancestor tile in its place. A style that must draw nothing there sets `sparse: false`.
This fork keeps the default `false` of the specification, so that the validator and the types agree with MapLibre.
