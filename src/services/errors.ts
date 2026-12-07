import axios from 'axios'

/**
 * Das Backend meldet mit 409 einen Konflikt: Überschneidung mit einem anderen Eintrag, ein Antrag, der nicht mehr
 * offen ist, oder eine Änderung, die zwischenzeitlich jemand anderes gemacht hat (Version).
 * message ist der Text des Backends (Feld detail der Problem-Antwort), sonst ein allgemeiner Hinweis.
 */
export class ConflictError extends Error {
  constructor(message = 'Der Eintrag steht im Konflikt mit einem bestehenden Eintrag.') {
    super(message)
    this.name = 'ConflictError'
  }
}

/** Macht aus einer 409-Antwort einen ConflictError. Alle anderen Fehler bleiben unverändert. */
export function asConflict(error: unknown): unknown {
  if (axios.isAxiosError(error) && error.response?.status === 409) {
    const detail = (error.response.data as { detail?: unknown } | undefined)?.detail
    return new ConflictError(typeof detail === 'string' && detail ? detail : undefined)
  }
  return error
}
