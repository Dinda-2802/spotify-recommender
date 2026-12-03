
import fs from 'node:fs'
import path from 'node:path'
import { getSpotifyEngine } from '@/lib/spotify-engine'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CACHE_DIR = path.join(
  process.cwd(),
  '.cache',
  'spotify',
)

const CACHE_FILE = path.join(
  CACHE_DIR,
  'overview-cache.json',
)

const DATA_DIR = path.resolve(process.cwd(), '..')

const CLUSTER_DIR = path.join(
  DATA_DIR,
  'hasil_clustering',
  'lagu_dengan_cluster',
)

const CLEAN_FILE = path.join(
  DATA_DIR,
  'data_clean',
  'tracks_clean.csv',
)

const EVALUATION_DIR = path.join(
  DATA_DIR,
  'hasil_evaluasi',
)

function fileSignature(file: string) {
  if (!fs.existsSync(file)) return null

  const stat = fs.statSync(file)

  return {
    file,
    size: stat.size,
    modified: stat.mtimeMs,
  }
}

function datasetSignature() {
  const clusterFiles = fs.existsSync(CLUSTER_DIR)
    ? fs.readdirSync(CLUSTER_DIR)
        .filter(name => /^part-.*\.csv$/i.test(name))
        .sort()
        .map(name => path.join(CLUSTER_DIR, name))
    : []

  const files = [
    ...clusterFiles,
    CLEAN_FILE,
    path.join(EVALUATION_DIR, 'k_selection.csv'),
    path.join(EVALUATION_DIR, 'ringkasan_evaluasi.csv'),
    path.join(EVALUATION_DIR, 'detail_query.csv'),
  ]

  return JSON.stringify(files.map(fileSignature))
}

export async function GET(request: Request) {
  const started = performance.now()

  try {
    const refresh =
      new URL(request.url).searchParams.get('refresh') === '1'

    const signature = datasetSignature()

    // Gunakan cache jika dataset belum berubah.
    if (!refresh && fs.existsSync(CACHE_FILE)) {
      try {
        const cached = JSON.parse(
          fs.readFileSync(CACHE_FILE, 'utf8'),
        )

        if (
          cached.version === 1 &&
          cached.signature === signature &&
          cached.overview?.source === 'dataset'
        ) {
          console.log(
            `[Spotify] Cache berhasil dimuat dalam ${(
              performance.now() - started
            ).toFixed(2)} ms`,
          )

          return Response.json(cached.overview)
        }
      } catch {
        console.warn(
          '[Spotify] Cache tidak valid. Membuat ulang cache.',
        )
      }
    }

    // Hitung ulang jika cache belum tersedia,
    // dataset berubah, atau pengguna meminta refresh.
    console.log('[Spotify] Memproses dataset...')

    const overview = getSpotifyEngine(true).overview()

    // Jangan menyimpan data demo sebagai cache dataset asli.
    if (overview.source === 'dataset') {
      try {
        fs.mkdirSync(CACHE_DIR, { recursive: true })

        const temporaryFile = `${CACHE_FILE}.tmp`

        fs.writeFileSync(
          temporaryFile,
          JSON.stringify({
            version: 1,
            signature,
            overview,
          }),
          'utf8',
        )

        fs.renameSync(temporaryFile, CACHE_FILE)

        console.log('[Spotify] Cache berhasil disimpan.')
      } catch (cacheError) {
        console.warn(
          '[Spotify] Gagal menyimpan cache:',
          cacheError,
        )
      }
    }

    console.log(
      `[Spotify] Dataset selesai diproses dalam ${(
        performance.now() - started
      ).toFixed(2)} ms`,
    )

    return Response.json(overview)

  } catch (error) {
    console.error('[Spotify Overview Error]', error)

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Gagal memuat ringkasan dataset.',
      },
      { status: 500 },
    )
  }
}
