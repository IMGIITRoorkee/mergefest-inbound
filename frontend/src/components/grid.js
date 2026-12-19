// Helpers for MUI X DataGrid 9, which dropped onCellEditCommit and changed the shape of the selection.

// Turns a per-cell handler, called with { id, field, value, row }, into a processRowUpdate.
export function commitCellEdits(onCommit) {
  return (newRow, oldRow) => {
    for (const field of Object.keys(newRow)) {
      if (newRow[field] !== oldRow[field]) {
        onCommit({ id: newRow.id, field, value: newRow[field], row: newRow });
      }
    }
    return newRow;
  };
}

// The rows a selection picks. "Select all" arrives as { type: "exclude", ids } listing the rows left out.
export function selectedRows(selection, rows) {
  const ids = selection.ids;
  return rows.filter((row) =>
    selection.type === "exclude" ? !ids.has(row.id) : ids.has(row.id),
  );
}

// initialState for a grid that starts on the first page with this many rows.
export function firstPage(pageSize) {
  return { pagination: { paginationModel: { page: 0, pageSize } } };
}
