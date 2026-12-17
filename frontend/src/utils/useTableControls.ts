import { useState, useMemo, useEffect, type Dispatch, type SetStateAction } from 'react';

export type SortDirection = 'asc' | 'desc';

export interface TableControlsOptions<T> {
    items: T[];
    initialPageSize?: number;
    initialSortKey?: string | null;
    initialSortDir?: SortDirection;
    sortAccessors?: Record<string, (item: T) => string | number | boolean | null | undefined>;
    getSortValue?: (item: T, key: string) => string | number | boolean | null | undefined;
}

type TableControlsHookOptions<T> = Omit<TableControlsOptions<T>, 'items'>;

/**
 * Reusable client-side sorting + pagination hook for Admin tables.
 * Supports both `useTableControls({ items, ... })` and `useTableControls(items, { ... })`.
 * Automatically resets to page 1 when the filtered list shrinks below the current page.
 */
export function useTableControls<T>(options: TableControlsOptions<T>): {
    page: number;
    setPage: Dispatch<SetStateAction<number>>;
    pageSize: number;
    setPageSize: (nextSize: number) => void;
    totalItems: number;
    totalPages: number;
    startIndex: number;
    endIndex: number;
    sortKey: string | null;
    sortDir: SortDirection;
    toggleSort: (key: string) => void;
    getSortIndicator: (key: string) => string;
    sortedItems: T[];
    paginatedItems: T[];
};
export function useTableControls<T>(items: T[], options?: TableControlsHookOptions<T>): {
    page: number;
    setPage: Dispatch<SetStateAction<number>>;
    pageSize: number;
    setPageSize: (nextSize: number) => void;
    totalItems: number;
    totalPages: number;
    startIndex: number;
    endIndex: number;
    sortKey: string | null;
    sortDir: SortDirection;
    toggleSort: (key: string) => void;
    getSortIndicator: (key: string) => string;
    sortedItems: T[];
    paginatedItems: T[];
};
export function useTableControls<T>(
    itemsOrOptions: T[] | TableControlsOptions<T>,
    maybeOptions?: TableControlsHookOptions<T>
) {
    const resolved: TableControlsOptions<T> = Array.isArray(itemsOrOptions)
        ? { items: itemsOrOptions, ...(maybeOptions || {}) }
        : itemsOrOptions;

    const {
        items,
        initialPageSize = 10,
        initialSortKey = null,
        initialSortDir = 'desc',
        sortAccessors = {},
        getSortValue,
    } = resolved;

    const [page, setPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(initialPageSize);
    const [sortKey, setSortKey] = useState<string | null>(initialSortKey);
    const [sortDir, setSortDir] = useState<SortDirection>(initialSortDir);

    const toggleSort = (key: string) => {
        if (sortKey === key) {
            setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortDir('asc');
        }
        setPage(1);
    };

    const sortedItems = useMemo(() => {
        if (!sortKey) return items;
        const accessor = sortAccessors[sortKey];
        const copy = [...items];
        copy.sort((a, b) => {
            const valA = accessor
                ? accessor(a)
                : getSortValue
                ? getSortValue(a, sortKey)
                : (a as any)?.[sortKey];
            const valB = accessor
                ? accessor(b)
                : getSortValue
                ? getSortValue(b, sortKey)
                : (b as any)?.[sortKey];

            if (valA === valB) return 0;
            if (valA === null || valA === undefined || valA === '') return 1;
            if (valB === null || valB === undefined || valB === '') return -1;

            let cmp = 0;
            if (typeof valA === 'number' && typeof valB === 'number') {
                cmp = valA - valB;
            } else if (typeof valA === 'boolean' && typeof valB === 'boolean') {
                cmp = Number(valA) - Number(valB);
            } else {
                cmp = String(valA).localeCompare(String(valB), undefined, {
                    numeric: true,
                    sensitivity: 'base',
                });
            }
            return sortDir === 'asc' ? cmp : -cmp;
        });
        return copy;
    }, [items, sortKey, sortDir, sortAccessors, getSortValue]);

    const totalItems = sortedItems.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

    useEffect(() => {
        if (page > totalPages) {
            setPage(totalPages);
        }
    }, [page, totalPages]);

    const paginatedItems = useMemo(() => {
        const start = (page - 1) * pageSize;
        return sortedItems.slice(start, start + pageSize);
    }, [sortedItems, page, pageSize]);

    const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
    const endIndex = Math.min(page * pageSize, totalItems);

    const handlePageSizeChange = (nextSize: number) => {
        setPageSize(nextSize);
        setPage(1);
    };

    const getSortIndicator = (key: string) => {
        if (sortKey !== key) return '↕';
        return sortDir === 'asc' ? '↑' : '↓';
    };

    return {
        page,
        setPage,
        pageSize,
        setPageSize: handlePageSizeChange,
        totalItems,
        totalPages,
        startIndex,
        endIndex,
        sortKey,
        sortDir,
        toggleSort,
        getSortIndicator,
        sortedItems,
        paginatedItems,
    };
}
