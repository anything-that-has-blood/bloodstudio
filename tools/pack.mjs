// Compresses the files of the built page as far as brotli goes, which takes too long for the server: node tools/pack.mjs web/dist
import { globSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { brotliCompressSync, constants } from 'node:zlib'

for (const file of globSync(`${process.argv[2]}/**/*.{js,css,json,wasm,svg}`)) {
  if (statSync(file).size < 1000) continue
  const raw = readFileSync(file)
  writeFileSync(`${file}.br`, brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }))
}
