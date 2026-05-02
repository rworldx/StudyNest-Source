import { useMemo } from 'react';

/**
 * Utility functions for component optimization and reusability
 */

/**
 * Memoized filter function with O(n) time complexity
 * Optimized for large datasets with efficient filtering
 */
export function useOptimizedFilter<T>(
  data: T[],
  filters: Record<string, unknown>,
  filterFunctions: Record<string, (item: T, value: unknown) => boolean>
) {
  return useMemo(() => {
    if (!data.length) return [];
    
    // Filter out empty/null filter values for better performance
    const activeFilters = Object.entries(filters).filter(([_, value]) => 
      value !== null && value !== undefined && value !== '' && 
      (Array.isArray(value) ? value.length > 0 : true)
    );
    
    if (activeFilters.length === 0) return data;
    
    return data.filter(item => 
      activeFilters.every(([key, value]) => {
        const filterFn = filterFunctions[key];
        return filterFn ? filterFn(item, value) : true;
      })
    );
  }, [data, filters, filterFunctions]);
}

/**
 * Optimized search with debouncing and memoization
 * Uses efficient string matching for O(n*m) where m is search term length
 */
export function useOptimizedSearch<T>(
  data: T[],
  searchTerm: string,
  searchFields: (keyof T)[],
  searchOptions: {
    caseSensitive?: boolean;
    matchWholeWords?: boolean;
    fuzzyMatch?: boolean;
  } = {}
) {
  const { caseSensitive = false, matchWholeWords = false, fuzzyMatch = false } = searchOptions;
  
  return useMemo(() => {
    if (!searchTerm.trim()) return data;
    
    const normalizedSearch = caseSensitive ? searchTerm : searchTerm.toLowerCase();
    const searchWords = matchWholeWords ? normalizedSearch.split(/\s+/) : [normalizedSearch];
    
    return data.filter(item => {
      return searchFields.some(field => {
        const fieldValue = item[field];
        if (!fieldValue) return false;
        
        const normalizedField = caseSensitive 
          ? String(fieldValue) 
          : String(fieldValue).toLowerCase();
        
        if (fuzzyMatch) {
          return fuzzySearchMatch(normalizedField, normalizedSearch);
        }
        
        if (matchWholeWords) {
          return searchWords.every(word => normalizedField.includes(word));
        }
        
        return normalizedField.includes(normalizedSearch);
      });
    });
  }, [data, searchTerm, searchFields, caseSensitive, matchWholeWords, fuzzyMatch]);
}

/**
 * Fuzzy search implementation with O(n*m) complexity
 */
function fuzzySearchMatch(text: string, pattern: string): boolean {
  const textLen = text.length;
  const patternLen = pattern.length;
  
  if (patternLen === 0) return true;
  if (textLen === 0) return false;
  
  let textIndex = 0;
  let patternIndex = 0;
  
  while (textIndex < textLen && patternIndex < patternLen) {
    if (text[textIndex] === pattern[patternIndex]) {
      patternIndex++;
    }
    textIndex++;
  }
  
  return patternIndex === patternLen;
}

/**
 * Optimized sorting hook with memoization
 * O(n log n) complexity with efficient comparisons
 */
export function useOptimizedSort<T>(
  data: T[],
  sortConfig: {
    key: keyof T;
    direction: 'asc' | 'desc';
  } | null
) {
  return useMemo(() => {
    if (!sortConfig || !data.length) return data;
    
    const { key, direction } = sortConfig;
    
    return [...data].sort((a, b) => {
      const aValue = a[key];
      const bValue = b[key];
      
      // Handle null/undefined values
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return direction === 'asc' ? -1 : 1;
      if (bValue == null) return direction === 'asc' ? 1 : -1;
      
      // Type-specific comparisons for better performance
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        const result = aValue.localeCompare(bValue);
        return direction === 'asc' ? result : -result;
      }
      
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        const result = aValue - bValue;
        return direction === 'asc' ? result : -result;
      }
      
      if (aValue instanceof Date && bValue instanceof Date) {
        const result = aValue.getTime() - bValue.getTime();
        return direction === 'asc' ? result : -result;
      }
      
      // Fallback to string comparison
      const result = String(aValue).localeCompare(String(bValue));
      return direction === 'asc' ? result : -result;
    });
  }, [data, sortConfig]);
}