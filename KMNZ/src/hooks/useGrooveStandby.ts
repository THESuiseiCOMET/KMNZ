import { useEffect, useState } from 'react'

export function useGrooveStandby(hasPlayer: boolean, captureActive: boolean, receiving: boolean) {
  const [received, setReceived] = useState(false)
  useEffect(() => {
    if (!captureActive) setReceived(false)
    else if (receiving) setReceived(true)
  }, [captureActive, receiving])
  return !hasPlayer && !receiving && (!captureActive || !received)
}
