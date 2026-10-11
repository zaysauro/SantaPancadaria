"""Lossless CPS-1 diagnostic 16x16 tile codec.

Uses the same 4-plane bit ordering as cps1_bitplane_decoder.py.
This module is a *codec*, not a character/animation mapper.
No ROM data or commercial game graphics are bundled.
"""
from __future__ import annotations

TILE_BYTES = 128
TILE_SIDE = 16


def decode_tile(raw: bytes) -> list[list[int]]:
    """Decode one 128-byte 16x16 4bpp CPS-1 tile to 0..15 indices."""
    if len(raw) != TILE_BYTES:
        raise ValueError("CPS-1 tile must contain exactly 128 bytes")
    pixels = []
    for y in range(TILE_SIDE):
        row = []
        for half in range(2):
            word = int.from_bytes(raw[y * 8 + half * 4:y * 8 + half * 4 + 4], "little")
            for x in range(8):
                row.append(sum(((word >> (8 * plane + 7 - x)) & 1) << plane for plane in range(4)))
        pixels.append(row)
    return pixels


def encode_tile(pixels: list[list[int]]) -> bytes:
    """Inverse of decode_tile; preserves every bit on roundtrip."""
    if len(pixels) != TILE_SIDE or any(len(row) != TILE_SIDE for row in pixels):
        raise ValueError("Expected 16 rows of 16 palette indices")
    out = bytearray()
    for row in pixels:
        for half in range(2):
            word = 0
            for x, value in enumerate(row[half * 8:half * 8 + 8]):
                if not isinstance(value, int) or not 0 <= value <= 15:
                    raise ValueError("Palette index must be an integer from 0 to 15")
                for plane in range(4):
                    word |= ((value >> plane) & 1) << (8 * plane + 7 - x)
            out.extend(word.to_bytes(4, "little"))
    return bytes(out)


def replace_tile(bank: bytes, tile_index: int, pixels: list[list[int]]) -> bytes:
    """Return a copy of the bank with one tile replaced."""
    start = tile_index * TILE_BYTES
    if tile_index < 0 or start + TILE_BYTES > len(bank):
        raise IndexError("Tile outside graphics bank")
    modified = bytearray(bank)
    modified[start:start + TILE_BYTES] = encode_tile(pixels)
    return bytes(modified)


if __name__ == "__main__":
    import random
    random.seed(20261010)
    samples = [bytes(128), bytes([255]) * 128, bytes(range(128))]
    samples += [random.randbytes(128) for _ in range(250)]
    for raw in samples:
        assert encode_tile(decode_tile(raw)) == raw
    for _ in range(250):
        pixels = [[random.randrange(16) for _ in range(16)] for _ in range(16)]
        assert decode_tile(encode_tile(pixels)) == pixels
    print(f"PASS: {len(samples)} raw tile roundtrips + 250 pixel roundtrips")
