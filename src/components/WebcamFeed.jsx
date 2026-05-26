import { useEffect, useRef } from 'react'

export default function WebcamFeed() {

  const videoRef = useRef(null)

  useEffect(() => {

    let stream

    async function initCamera() {

      try {

        stream =
          await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          })

        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }

      } catch (err) {
        console.error(err)
      }
    }

    initCamera()

    return () => {

      if (stream) {
        stream
          .getTracks()
          .forEach((track) => track.stop())
      }
    }

  }, [])

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-cover scale-x-[-1]"
    />
  )
}