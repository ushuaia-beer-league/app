import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AvatarRecord } from './avatarCatalogue'
import { AvatarsScreen, type AvatarsApi } from './AvatarsScreen'

const stick: AvatarRecord = {
  id: 'stick',
  name: 'Palo de hockey',
  imagePath: 'avatars/stick.png',
  displayOrder: 0,
  active: true,
}
const beer: AvatarRecord = {
  id: 'beer',
  name: 'Cerveza',
  imagePath: 'avatars/beer.png',
  displayOrder: 1,
  active: true,
}

function fakeApi(avatars: AvatarRecord[] = [stick, beer]) {
  return {
    load: vi.fn().mockResolvedValue({ ok: true, data: avatars }),
    add: vi.fn(),
    rename: vi.fn().mockResolvedValue({ ok: true, data: null }),
    setActive: vi.fn().mockResolvedValue({ ok: true, data: null }),
    saveOrder: vi.fn().mockResolvedValue({ ok: true, data: null }),
    remove: vi.fn().mockResolvedValue({ ok: true, data: { fileLeft: false } }),
    imageUrl: (path: string) => `https://media.example/${path}`,
  } satisfies AvatarsApi
}

function renderScreen(api: AvatarsApi) {
  return render(
    <MemoryRouter>
      <AvatarsScreen api={api} />
    </MemoryRouter>,
  )
}

function rowOf(name: string) {
  const row = screen.getByRole('heading', { name }).closest('li')
  if (!row) throw new Error(`no row for ${name}`)
  return row
}

function png(name = 'guantes.png') {
  return new File(['x'], name, { type: 'image/png' })
}

describe('the avatar catalogue in the panel', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists the catalogue in order with its images', async () => {
    renderScreen(fakeApi())

    expect(
      await screen.findByRole('heading', { name: 'Avatares' }),
    ).toBeVisible()
    expect(
      screen.getByText('2 avatares; 2 se ofrecen en Mi cuenta.'),
    ).toBeVisible()
    expect(
      screen.getByRole('img', { name: 'Avatar Palo de hockey' }),
    ).toHaveAttribute('src', 'https://media.example/avatars/stick.png')
  })

  it('says what players get while the catalogue is empty', async () => {
    renderScreen(fakeApi([]))

    expect(
      await screen.findByText(/Todavía no hay avatares\. Mientras tanto/),
    ).toBeVisible()
  })

  it('shows why the catalogue could not be read', async () => {
    const api = fakeApi()
    api.load.mockResolvedValue({ ok: false, because: 'sin conexión' })
    renderScreen(api)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos leer los avatares: sin conexión',
    )
  })

  it('adds an avatar with its name and image, after the last one', async () => {
    const api = fakeApi()
    const gloves = {
      ...stick,
      id: 'gloves',
      name: 'Guantes de arquero',
      displayOrder: 2,
    }
    api.add.mockResolvedValue({ ok: true, data: gloves })
    renderScreen(api)

    fireEvent.change(
      await screen.findByLabelText('Nombre', { selector: '#avatar-new-name' }),
      {
        target: { value: 'Guantes de arquero' },
      },
    )
    const file = png()
    fireEvent.change(screen.getByLabelText('Imagen'), {
      target: { files: [file] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Agregar avatar' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Agregamos «Guantes de arquero».',
    )
    expect(api.add).toHaveBeenCalledWith('Guantes de arquero', file, 2)
    expect(rowOf('Guantes de arquero')).toBeVisible()
  })

  it('refuses to add without a name, without an image or with a file that is not an image', async () => {
    const api = fakeApi()
    renderScreen(api)
    const add = await screen.findByRole('button', { name: 'Agregar avatar' })

    fireEvent.change(screen.getByLabelText('Imagen'), {
      target: { files: [png()] },
    })
    fireEvent.click(add)
    expect(await screen.findByRole('alert')).toHaveTextContent('Poné un nombre')

    fireEvent.change(
      screen.getByLabelText('Nombre', { selector: '#avatar-new-name' }),
      {
        target: { value: 'Tejo' },
      },
    )
    fireEvent.change(screen.getByLabelText('Imagen'), {
      target: {
        files: [new File(['%PDF'], 'tejo.pdf', { type: 'application/pdf' })],
      },
    })
    fireEvent.click(add)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'no es una imagen',
    )

    fireEvent.change(screen.getByLabelText('Imagen'), { target: { files: [] } })
    fireEvent.click(add)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Elegí la imagen del avatar.',
    )
    expect(api.add).not.toHaveBeenCalled()
  })

  it('keeps the form filled when the database refuses the new avatar', async () => {
    const api = fakeApi()
    api.add.mockResolvedValue({ ok: false, because: 'tu rol no tiene permiso' })
    renderScreen(api)

    const name = await screen.findByLabelText('Nombre', {
      selector: '#avatar-new-name',
    })
    fireEvent.change(name, { target: { value: 'Arco' } })
    fireEvent.change(screen.getByLabelText('Imagen'), {
      target: { files: [png()] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Agregar avatar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'tu rol no tiene permiso',
    )
    expect(name).toHaveValue('Arco')
  })

  it('moves an avatar and writes the new order', async () => {
    const api = fakeApi()
    renderScreen(api)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Subir Cerveza en el orden' }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Guardamos el orden.',
    )
    expect(api.saveOrder).toHaveBeenCalledWith([
      { id: 'beer', displayOrder: 0 },
      { id: 'stick', displayOrder: 1 },
    ])
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent)
    expect(titles).toEqual(['Cerveza', 'Palo de hockey'])
  })

  it('keeps the order on screen when the database refuses it', async () => {
    const api = fakeApi()
    api.saveOrder.mockResolvedValue({ ok: false, because: 'sin permiso.' })
    renderScreen(api)

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Bajar Palo de hockey en el orden',
      }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar el orden',
    )
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent)
    expect(titles).toEqual(['Palo de hockey', 'Cerveza'])
  })

  it('stops offering an avatar and offers it again', async () => {
    const api = fakeApi()
    renderScreen(api)

    await screen.findByRole('heading', { name: 'Cerveza' })
    fireEvent.click(
      within(rowOf('Cerveza')).getByRole('button', {
        name: 'Dejar de ofrecer',
      }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      '«Cerveza» ya no se ofrece.',
    )
    expect(api.setActive).toHaveBeenCalledWith('beer', false)
    expect(within(rowOf('Cerveza')).getByText('No se ofrece')).toBeVisible()
    expect(
      screen.getByText('2 avatares; uno se ofrece en Mi cuenta.'),
    ).toBeVisible()

    fireEvent.click(
      within(rowOf('Cerveza')).getByRole('button', {
        name: 'Volver a ofrecer',
      }),
    )
    expect(
      await screen.findByText('«Cerveza» se ofrece otra vez.'),
    ).toBeVisible()
  })

  it('renames an avatar', async () => {
    const api = fakeApi()
    renderScreen(api)

    fireEvent.change(
      await screen.findByLabelText('Nombre', { selector: '#avatar-name-beer' }),
      {
        target: { value: '  Chopp ' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }))

    expect(await screen.findByRole('heading', { name: 'Chopp' })).toBeVisible()
    expect(api.rename).toHaveBeenCalledWith('beer', '  Chopp ')
  })

  it('deletes only after a confirmation, and explains when somebody chose it', async () => {
    const api = fakeApi()
    api.remove.mockResolvedValueOnce({
      ok: false,
      because:
        'Este avatar lo eligió al menos una cuenta, así que no se puede borrar.',
    })
    renderScreen(api)

    await screen.findByRole('heading', { name: 'Cerveza' })
    fireEvent.click(
      within(rowOf('Cerveza')).getByRole('button', { name: 'Borrar' }),
    )
    expect(api.remove).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sí, borrar Cerveza' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'lo eligió al menos una cuenta',
    )
    expect(rowOf('Cerveza')).toBeVisible()

    fireEvent.click(
      within(rowOf('Cerveza')).getByRole('button', { name: 'Borrar' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Sí, borrar Cerveza' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Borramos «Cerveza».',
    )
    expect(screen.queryByRole('heading', { name: 'Cerveza' })).toBeNull()
  })
})
