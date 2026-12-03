-- Optional percentage coordinates used to place published missions on the existing map.
ALTER TABLE problem_statements ADD COLUMN map_x REAL;
ALTER TABLE problem_statements ADD COLUMN map_y REAL;
