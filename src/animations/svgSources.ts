/** SVG sources, fetched once (from the service worker cache, also offline). */
const sources = new Map<string, Promise<string>>()

export function svgSource(file: string): Promise<string> {
  let source = sources.get(file)
  if (!source) {
    source = fetch(file).then((response) => {
      if (!response.ok) throw new Error(`${file}: ${response.status}`)
      return response.text()
    })
    source.catch(() => sources.delete(file))
    sources.set(file, source)
  }
  return source
}

/** Warms up the SVG sources so the first play has no delay. */
export function preloadAnimations(files: string[]): void {
  for (const file of files) void svgSource(file).catch(() => undefined)
}
