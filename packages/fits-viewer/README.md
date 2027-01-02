# fits-viewer

Reads FITS images and shows them in a web page. It does not depend on any framework, and its only dependency is [fflate](https://github.com/101arrowz/fflate).

It is developed as part of [boson](https://github.com/albireox/boson), but it does not use anything from it, so that it can be moved to its own repository.

## Usage

```ts
import { FitsViewer, readFits, readImage } from 'fits-viewer';

const response = await fetch('image.fits');
const image = readImage(readFits(await response.arrayBuffer()));
console.log(image.header.get('EXPTIME'), image.width, image.height);

const viewer = new FitsViewer(document.querySelector('#viewer'), {
  colormap: 'viridis',
  scale: 'asinh',
  limits: 'zscale',
  onPixel: (pixel) => console.log(pixel?.x, pixel?.y, pixel?.value),
});
viewer.setImage(image);
```

The viewer fills the element and follows its size. Call `destroy()` when it is not needed any more.

- `setImage(image)` shows another image, or none if it is `null`. The zoom does not change if the size is the same.
- `setSettings({ colormap, scale, limits })` changes how the values are shown. The options are in `COLORMAPS`, `SCALES`, and `LIMITS`. The limits can also be two numbers.
- `zoomBy(factor)`, `zoomToFit()`, and `reset()`, which also restores the contrast.
- `getLimits()` returns the values with the first and last colours.

The positions follow the FITS convention: the centre of the first pixel, at the bottom left, is (1, 1).

## Mouse

| Action                                            | Effect                                    |
| ------------------------------------------------- | ----------------------------------------- |
| Drag                                              | Move the image                            |
| Wheel, or pinch in a trackpad                     | Zoom at the position of the pointer       |
| Drag with the right button, or with Ctrl or Shift | Contrast (vertical) and bias (horizontal) |

The image cannot be smaller than what fits in the element, or be moved out of it.

A drag does not produce a click, so the page can use the clicks and double clicks for something else.

## Supported files

- Images in the primary or any other extension, with all the values of `BITPIX`, and `BSCALE`, `BZERO`, and `BLANK`. Only the first image is read, and only the first plane if it has more than two axes.
- Images compressed by tiles with `RICE_1`, `GZIP_1`, and `GZIP_2`, and complete files compressed with gzip.
- Not supported: the other compression algorithms (for example, `HCOMPRESS_1`), images with decimals compressed with loss using dithering or an algorithm other than `RICE_1`, and world coordinates.

## Design

- It is written in TypeScript instead of WebAssembly. In WebKit, reading and colouring a compressed image of 512 by 512 pixels takes about 6 ms, and one of 2048 by 2048 about 60 ms. The same code in C takes 2 and 14 ms, which does not justify another toolchain, or a content security policy that allows WebAssembly.
- It uses a 2D canvas instead of WebGL. The colours are only calculated when the image or the settings change, and the browser does the zoom.
- The limits and scales are those of DS9, and the zscale algorithm is that of IRAF.
