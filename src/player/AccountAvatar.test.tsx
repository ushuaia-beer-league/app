import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountHeader } from './AccountAvatar'
import * as queries from './avatarQueries'
import * as avatars from './avatars'

vi.mock('./avatarQueries', () => ({
  loadMyAvatar: vi.fn(),
  loadAvatarCatalogue: vi.fn(),
  chooseCatalogueAvatar: vi.fn(),
  uploadAvatarPhoto: vi.fn(),
  chooseOwnPhoto: vi.fn(),
  clearAvatar: vi.fn(),
  deleteAvatarPhoto: vi.fn(),
}))
vi.mock('./avatars', async (load) => ({
  ...(await load<typeof avatars>()),
  squareAvatarPhoto: vi.fn(),
}))

const stick = {
  id: 'stick',
  name: 'Palo de hockey',
  url: 'https://x/stick.png',
}
const puck = { id: 'puck', name: 'Tejo', url: 'https://x/puck.png' }
const photo = { kind: 'photo', url: 'https://x/signed' } as const

function renderHeader() {
  return render(
    <AccountHeader userId="user-1" name="Ana Pérez" username="anaperez" />,
  )
}

async function openPicker() {
  fireEvent.click(await screen.findByRole('button', { name: 'Cambiar avatar' }))
}

function pickFile(file: File) {
  fireEvent.change(screen.getByLabelText('Elegí tu foto'), {
    target: { files: [file] },
  })
}

function jpeg(size?: number) {
  const file = new File(['x'], 'cara.jpg', { type: 'image/jpeg' })
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('the account avatar', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(queries.loadMyAvatar).mockResolvedValue(null)
    vi.mocked(queries.loadAvatarCatalogue).mockResolvedValue([stick, puck])
    vi.mocked(avatars.squareAvatarPhoto).mockResolvedValue(
      new Blob(['small'], { type: 'image/jpeg' }),
    )
  })

  it('offers only the own photo, and keeps the initials, when the catalogue is empty', async () => {
    vi.mocked(queries.loadAvatarCatalogue).mockResolvedValue([])
    renderHeader()
    await openPicker()

    expect(
      await screen.findByText(
        'La liga todavía no cargó avatares. Podés subir tu foto.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Subir mi foto' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Quitar avatar' })).toBeNull()
    expect(screen.getByText('AP')).toBeVisible()
  })

  it('saves a catalogue avatar and shows it', async () => {
    vi.mocked(queries.loadMyAvatar)
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ kind: 'catalogue', ...stick })
    renderHeader()
    await openPicker()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Palo de hockey' }),
    )

    expect(
      await screen.findByRole('img', { name: 'Palo de hockey' }),
    ).toBeVisible()
    expect(queries.chooseCatalogueAvatar).toHaveBeenCalledWith('stick')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tu avatar quedó guardado.',
    )
    expect(queries.deleteAvatarPhoto).not.toHaveBeenCalled()
  })

  it('refuses an avatar the league retired meanwhile and reloads the list', async () => {
    vi.mocked(queries.chooseCatalogueAvatar).mockRejectedValue({
      code: '22023',
    })
    renderHeader()
    await openPicker()
    fireEvent.click(await screen.findByRole('button', { name: 'Tejo' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ese avatar ya no está disponible. Elegí otro.',
    )
    await waitFor(() =>
      expect(queries.loadAvatarCatalogue).toHaveBeenCalledTimes(2),
    )
    expect(queries.loadMyAvatar).toHaveBeenCalledTimes(1)
  })

  it('refuses a file that is not an image before preparing it', async () => {
    renderHeader()
    await openPicker()
    pickFile(new File(['%PDF'], 'ficha.pdf', { type: 'application/pdf' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La foto tiene que ser JPG, PNG o WEBP.',
    )
    expect(avatars.squareAvatarPhoto).not.toHaveBeenCalled()
    expect(queries.uploadAvatarPhoto).not.toHaveBeenCalled()
  })

  it('refuses a photo too heavy to pick, and one still too heavy once cropped', async () => {
    renderHeader()
    await openPicker()
    pickFile(jpeg(26 * 1024 * 1024))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La foto pesa más de 25 MB. Elegí una más liviana.',
    )

    vi.mocked(avatars.squareAvatarPhoto).mockResolvedValue(
      new Blob([new Uint8Array(avatars.AVATAR_PHOTO_MAX_BYTES + 1)], {
        type: 'image/jpeg',
      }),
    )
    pickFile(jpeg())
    expect(
      await screen.findByText(
        'La foto sigue pesando demasiado después de reducirla. Probá con otra.',
      ),
    ).toBeVisible()
    expect(queries.uploadAvatarPhoto).not.toHaveBeenCalled()
  })

  it('says so when the browser cannot prepare the photo', async () => {
    vi.mocked(avatars.squareAvatarPhoto).mockRejectedValue(
      new Error('no canvas'),
    )
    renderHeader()
    await openPicker()
    pickFile(jpeg())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos preparar la foto. Probá con otra.',
    )
    expect(queries.uploadAvatarPhoto).not.toHaveBeenCalled()
  })

  it('keeps the previous avatar when the upload fails', async () => {
    vi.mocked(queries.loadMyAvatar).mockResolvedValue({
      kind: 'catalogue',
      ...stick,
    })
    vi.mocked(queries.uploadAvatarPhoto).mockRejectedValue(new Error('offline'))
    renderHeader()
    await openPicker()
    pickFile(jpeg())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos subir la foto. Tu avatar anterior sigue igual.',
    )
    expect(queries.chooseOwnPhoto).not.toHaveBeenCalled()
    expect(queries.loadMyAvatar).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('img', { name: 'Palo de hockey' })).toBeVisible()
  })

  it('keeps the previous avatar when the photo uploads but cannot be chosen', async () => {
    vi.mocked(queries.loadMyAvatar).mockResolvedValue({
      kind: 'catalogue',
      ...stick,
    })
    vi.mocked(queries.chooseOwnPhoto).mockRejectedValue({ code: '22023' })
    renderHeader()
    await openPicker()
    pickFile(jpeg())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar tu avatar. Probá de nuevo.',
    )
    expect(screen.getByRole('img', { name: 'Palo de hockey' })).toBeVisible()
  })

  it('uploads the cropped photo and shows it', async () => {
    const cropped = new Blob(['cropped'], { type: 'image/jpeg' })
    vi.mocked(avatars.squareAvatarPhoto).mockResolvedValue(cropped)
    vi.mocked(queries.loadMyAvatar)
      .mockResolvedValueOnce(null)
      .mockResolvedValue(photo)
    renderHeader()
    await openPicker()
    pickFile(jpeg())

    expect(await screen.findByRole('img', { name: 'Tu foto' })).toBeVisible()
    expect(queries.uploadAvatarPhoto).toHaveBeenCalledWith('user-1', cropped)
    expect(queries.chooseOwnPhoto).toHaveBeenCalledOnce()
  })

  it('deletes the stored photo when the avatar moves away from it', async () => {
    vi.mocked(queries.loadMyAvatar).mockResolvedValue(photo)
    renderHeader()
    await openPicker()
    fireEvent.click(await screen.findByRole('button', { name: 'Tejo' }))

    await waitFor(() =>
      expect(queries.deleteAvatarPhoto).toHaveBeenCalledWith('user-1'),
    )
    expect(queries.chooseCatalogueAvatar).toHaveBeenCalledWith('puck')
  })

  it('removes the avatar, and offers to retry when the photo could not be deleted', async () => {
    vi.mocked(queries.loadMyAvatar)
      .mockResolvedValueOnce(photo)
      .mockResolvedValue(null)
    vi.mocked(queries.deleteAvatarPhoto)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined)
    renderHeader()
    await openPicker()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Quitar avatar' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu foto anterior sigue guardada en privado: no pudimos borrarla.',
    )
    expect(queries.clearAvatar).toHaveBeenCalledOnce()
    expect(await screen.findByText('AP')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Borrar mi foto' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(queries.deleteAvatarPhoto).toHaveBeenCalledTimes(2)
  })

  it('keeps the avatar when removing it fails', async () => {
    vi.mocked(queries.loadMyAvatar).mockResolvedValue({
      kind: 'catalogue',
      ...stick,
    })
    vi.mocked(queries.clearAvatar).mockRejectedValue(new Error('offline'))
    renderHeader()
    await openPicker()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Quitar avatar' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos quitar tu avatar. Probá de nuevo.',
    )
    expect(screen.getByRole('img', { name: 'Palo de hockey' })).toBeVisible()
  })

  it('falls back to the initials and offers a retry when the avatar cannot be read', async () => {
    vi.mocked(queries.loadMyAvatar).mockRejectedValueOnce(new Error('offline'))
    renderHeader()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar tu avatar.',
    )
    expect(screen.getByText('AP')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })
})
