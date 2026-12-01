import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayerCategoriesScreen } from './PlayerCategoriesScreen'
import type { PlayerSegment } from './playerCategoryQueries'

const queries = vi.hoisted(() => ({
  listPlayerSegments: vi.fn(),
  savePlayerCategory: vi.fn(),
}))
vi.mock('./playerCategoryQueries', () => queries)

const segments: PlayerSegment[] = [
  {
    record_key: 'p1',
    player_id: 'p1',
    full_name: 'Ana Pérez',
    sport_level: 'principiante',
    category: 2,
  },
  {
    record_key: 'p2',
    player_id: 'p2',
    full_name: 'Lis Alonso',
    sport_level: 'avanzado',
    category: null,
  },
  {
    record_key: 'account:u3',
    player_id: null,
    full_name: 'Cuenta Nueva',
    sport_level: null,
    category: null,
  },
]

function renderScreen() {
  return render(
    <MemoryRouter>
      <PlayerCategoriesScreen />
    </MemoryRouter>,
  )
}

const rowOf = (name: string) =>
  screen.getByRole('heading', { name }).closest('li') as HTMLElement
const names = () =>
  screen.queryAllByRole('heading', { level: 2 }).map((item) => item.textContent)

beforeEach(() => {
  vi.clearAllMocks()
  queries.listPlayerSegments.mockResolvedValue(segments)
  queries.savePlayerCategory.mockResolvedValue(undefined)
})

describe('the categories screen', () => {
  it('lists linked players and unlinked accounts with level and category', async () => {
    renderScreen()

    expect(await screen.findByText('3 de 3 jugadores')).toBeVisible()
    expect(
      within(rowOf('Ana Pérez')).getByText('Principiante · Categoría 2'),
    ).toBeVisible()
    expect(
      within(rowOf('Cuenta Nueva')).getByText('Sin nivel · Sin categoría'),
    ).toBeVisible()
  })

  it('combines the level and category filters, including unclassified', async () => {
    renderScreen()
    await screen.findByText('3 de 3 jugadores')

    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'uncategorized' },
    })
    expect(names()).toEqual(['Lis Alonso', 'Cuenta Nueva'])

    fireEvent.change(screen.getByLabelText('Nivel'), {
      target: { value: 'unknown' },
    })
    expect(names()).toEqual(['Cuenta Nueva'])

    fireEvent.change(screen.getByLabelText('Nivel'), {
      target: { value: 'intermedio' },
    })
    expect(names()).toEqual([])
    expect(screen.getByText('No hay jugadores para mostrar.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeDisabled()
  })

  it('offers no category editor to an account without a player record', async () => {
    renderScreen()
    await screen.findByText('3 de 3 jugadores')

    expect(
      within(rowOf('Cuenta Nueva')).queryByRole('button', {
        name: 'Editar categoría',
      }),
    ).toBeNull()
  })

  it('saves a positive whole number and reloads', async () => {
    renderScreen()
    await screen.findByText('3 de 3 jugadores')
    fireEvent.click(
      within(rowOf('Lis Alonso')).getByRole('button', {
        name: 'Editar categoría',
      }),
    )
    fireEvent.change(screen.getByLabelText('Categoría de Lis Alonso'), {
      target: { value: ' 3 ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('Lis Alonso quedó en la categoría 3.'),
    ).toBeVisible()
    expect(queries.savePlayerCategory).toHaveBeenCalledWith('p2', 3)
    expect(queries.listPlayerSegments).toHaveBeenCalledTimes(2)
  })

  it.each(['0', '1.5', '-2', 'A'])(
    'refuses %j without calling the database',
    async (value) => {
      renderScreen()
      await screen.findByText('3 de 3 jugadores')
      fireEvent.click(
        within(rowOf('Ana Pérez')).getByRole('button', {
          name: 'Editar categoría',
        }),
      )
      fireEvent.change(screen.getByLabelText('Categoría de Ana Pérez'), {
        target: { value },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

      expect(screen.getByRole('alert')).toHaveTextContent(
        'La categoría tiene que ser un número entero mayor que 0.',
      )
      expect(queries.savePlayerCategory).not.toHaveBeenCalled()
    },
  )

  it('clears a category', async () => {
    renderScreen()
    await screen.findByText('3 de 3 jugadores')
    fireEvent.click(
      within(rowOf('Ana Pérez')).getByRole('button', {
        name: 'Editar categoría',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Quitar categoría' }))

    expect(
      await screen.findByText('Ana Pérez quedó sin categoría.'),
    ).toBeVisible()
    expect(queries.savePlayerCategory).toHaveBeenCalledWith('p1', null)
  })

  it('keeps the editor open and says so when the save fails', async () => {
    queries.savePlayerCategory.mockRejectedValue(new Error('denied'))
    renderScreen()
    await screen.findByText('3 de 3 jugadores')
    fireEvent.click(
      within(rowOf('Ana Pérez')).getByRole('button', {
        name: 'Editar categoría',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar la categoría.',
    )
    expect(screen.getByLabelText('Categoría de Ana Pérez')).toBeEnabled()
    expect(queries.listPlayerSegments).toHaveBeenCalledTimes(1)
  })

  it('offers a retry when the list cannot be read', async () => {
    queries.listPlayerSegments.mockRejectedValueOnce(new Error('offline'))
    renderScreen()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar las categorías.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('3 de 3 jugadores')).toBeVisible()
  })

  it('exports only the filtered rows, without private details', async () => {
    let csv = ''
    const createObjectURL = vi.fn((blob: Blob) => {
      // Raw bytes: Blob.text() would drop the BOM the export must carry.
      void blob
        .arrayBuffer()
        .then(
          (bytes) =>
            (csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)),
        )
      return 'blob:segments'
    })
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
    renderScreen()
    await screen.findByText('3 de 3 jugadores')
    fireEvent.change(screen.getByLabelText('Nivel'), {
      target: { value: 'principiante' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }))

    await vi.waitFor(() => expect(csv).not.toBe(''))
    expect(click).toHaveBeenCalled()
    expect(csv).toBe(
      '﻿"Nombre","Nivel","Categoría","Ficha"\r\n"Ana Pérez","Principiante","2","Sí"\r\n',
    )
    click.mockRestore()
    vi.unstubAllGlobals()
  })
})
