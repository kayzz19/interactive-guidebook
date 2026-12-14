import Papa from 'papaparse'

export type CsvSchema<T> = {
  [Key in keyof T]-?: (value: string) => T[Key]
}

export interface CsvRecord<T> {
  row: number
  value: T
}

export interface CsvTable<T> {
  records: CsvRecord<T>[]
  issues: string[]
  unavailable: boolean
}

export async function loadCsv<T extends { id: string }>(
  file: string,
  schema: CsvSchema<T>,
  signal: AbortSignal,
  optionalColumns: readonly (keyof T & string)[] = [],
): Promise<CsvTable<T>> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { signal })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    return parseTable(file, await response.text(), schema, optionalColumns)
  } catch (error) {
    signal.throwIfAborted()
    const detail = error instanceof Error ? error.message : 'неизвестная ошибка'
    return {
      records: [],
      issues: [`${file} — не удалось прочитать таблицу (${detail}).`],
      unavailable: true,
    }
  }
}

function parseTable<T extends { id: string }>(
  file: string,
  content: string,
  schema: CsvSchema<T>,
  optionalColumns: readonly (keyof T & string)[],
): CsvTable<T> {
  const parsed = Papa.parse<string[]>(content, {
    delimiter: ',',
  })
  const [rawHeaders, ...rows] = parsed.data
  const headers = rawHeaders?.map((header) => header.trim()) ?? []
  const fields = Object.keys(schema) as (keyof T & string)[]
  const columnIndexes = new Map(headers.map((header, index) => [header, index]))

  if (
    parsed.errors.some((error) => error.row === undefined || error.row === 0) ||
    headers.length === 0 ||
    columnIndexes.size !== headers.length ||
    fields.some((field) => !columnIndexes.has(field) && !optionalColumns.includes(field))
  ) {
    return {
      records: [],
      issues: [`${file} — отсутствуют или некорректны заголовки таблицы.`],
      unavailable: true,
    }
  }

  const records: CsvRecord<T>[] = []
  const issues: string[] = []
  const invalidRows = new Set(parsed.errors.map((error) => error.row))
  const ids = new Set<string>()

  rows.forEach((cells, index) => {
    const row = index + 2
    const invalidFormat = invalidRows.has(index + 1)
    if (!invalidFormat && cells.length === 1 && !cells[0].trim()) {
      return
    }

    try {
      if (invalidFormat || cells.length !== headers.length) {
        throw new Error('некорректный формат записи CSV')
      }

      // Каждое поле модели заполняется своим преобразователем из схемы.
      const value = {} as T
      for (const field of fields) {
        const index = columnIndexes.get(field)
        const cell = index === undefined ? '' : cells[index].trim()
        try {
          value[field] = schema[field](cell)
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'некорректное значение'
          throw new Error(`${field} — ${detail}`, { cause: error })
        }
      }

      if (ids.has(value.id)) {
        throw new Error(`повторяющийся id «${value.id}»`)
      }
      ids.add(value.id)
      records.push({ row, value })
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'некорректная запись'
      issues.push(`${file}, запись ${row} — ${detail}.`)
    }
  })

  return { records, issues, unavailable: false }
}
