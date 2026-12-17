export const VIDEO_READINESS_TIMEOUT_MS = 8000

function createReadinessError(code) {
  const error = new Error(code)
  error.code = code
  return error
}

function getSchedulers(options = {}) {
  return {
    setTimeoutFn:
      options.setTimeoutFn ?? setTimeout,
    clearTimeoutFn:
      options.clearTimeoutFn ?? clearTimeout,
    requestFrame:
      options.requestFrame ??
      globalThis.requestAnimationFrame,
    cancelFrame:
      options.cancelFrame ??
      globalThis.cancelAnimationFrame,
  }
}

export function waitForVideoMetadata(
  video,
  options = {}
) {
  const {
    signal,
    timeoutMs = VIDEO_READINESS_TIMEOUT_MS,
  } = options

  if (video.readyState >= 1) {
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    const {
      setTimeoutFn,
      clearTimeoutFn,
    } = getSchedulers(options)
    let timeoutId

    function cleanup() {
      clearTimeoutFn(timeoutId)
      video.removeEventListener('loadedmetadata', onMetadata)
      signal?.removeEventListener('abort', onAbort)
    }

    function onMetadata() {
      cleanup()
      resolve()
    }

    function onAbort() {
      cleanup()
      reject(createReadinessError('video_wait_cancelled'))
    }

    timeoutId = setTimeoutFn(() => {
      cleanup()
      reject(createReadinessError('video_metadata_timeout'))
    }, timeoutMs)

    video.addEventListener('loadedmetadata', onMetadata)
    signal?.addEventListener('abort', onAbort, { once: true })

    if (signal?.aborted) {
      onAbort()
    }
  })
}

export function waitForVideoDimensions(
  video,
  options = {}
) {
  const {
    signal,
    timeoutMs = VIDEO_READINESS_TIMEOUT_MS,
  } = options

  if (video.videoWidth > 0 && video.videoHeight > 0) {
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    const {
      setTimeoutFn,
      clearTimeoutFn,
      requestFrame,
      cancelFrame,
    } = getSchedulers(options)
    let frameId = null
    let timeoutId

    function cleanup() {
      clearTimeoutFn(timeoutId)
      if (frameId !== null) {
        cancelFrame(frameId)
      }
      signal?.removeEventListener('abort', onAbort)
    }

    function onAbort() {
      cleanup()
      reject(createReadinessError('video_wait_cancelled'))
    }

    function check() {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        cleanup()
        resolve()
        return
      }

      frameId = requestFrame(check)
    }

    timeoutId = setTimeoutFn(() => {
      cleanup()
      reject(createReadinessError('video_dimensions_timeout'))
    }, timeoutMs)

    signal?.addEventListener('abort', onAbort, { once: true })

    if (signal?.aborted) {
      onAbort()
      return
    }

    if (!requestFrame || !cancelFrame) {
      reject(createReadinessError('video_scheduler_unavailable'))
      return
    }

    check()
  })
}
