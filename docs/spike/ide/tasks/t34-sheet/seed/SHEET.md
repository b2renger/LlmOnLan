# The sheet's rules

`evaluate(cells)` takes `{ "A1": "text typed", ... }` and returns `{ "A1": value, ... }` with one entry for every cell
whose text is not empty. Addresses in the result are in capitals.

## Cells

- A sheet has columns `A` to `Z` and rows `1` to `99`. An address is a letter and a row: `B7`. Addresses are not
  case-sensitive (`b7` is `B7`), in `cells` and in formulas alike.
- What a cell's text means, after the spaces around it are removed:
  - empty: the cell is empty (it has no entry in the result);
  - it starts with `=`: a formula;
  - it is a number (`12`, `-3.5`, `.5`, `1e3`): that number;
  - it is `TRUE` or `FALSE` (any case): that boolean;
  - anything else: that text.
- A value is a number, a text, a boolean, or an error (a text that starts with `#`, see Errors).
- A formula whose result is the value of an empty cell (`=B9` with nothing in B9) gives 0.

## Formulas

From the tightest to the loosest:

| | |
|---|---|
| values | numbers (`12`, `3.5`, `.5`), texts in double quotes (`"a ""quoted"" word"`: two quotes inside mean one), `TRUE`, `FALSE`, an address (`B7`, also written `$B$7`, `$B7` or `B$7`: the `$` signs change nothing), a function call, a parenthesised formula |
| `^` | power, right to left: `2^3^2` is 512 |
| `-` `+` in front | a negative or positive sign; it is looser than `^`: `-2^2` is -4 |
| `*` `/` | left to right |
| `+` `-` | left to right |
| `&` | joins two values as text |
| `=` `<>` `<` `>` `<=` `>=` | compare; the result is a boolean. Only one comparison in a row is needed: chains such as `1<2<3` are not used |

Spaces are allowed anywhere between the parts. Function names are not case-sensitive.

## Kinds of values in an operation

- Arithmetic (`^ * / + -`, and a sign) takes numbers. An empty cell counts as 0, `TRUE` as 1, `FALSE` as 0. A text
  gives `#VALUE!` (even a text that looks like a number, such as `"12"`).
- `&` turns each side into text: a number as JavaScript writes it (`3`, `2.5`), a boolean as `TRUE` or `FALSE`, an
  empty cell as nothing.
- A comparison takes two numbers (an empty cell counts as 0, a boolean as 1 or 0) or two texts; a number against a
  text gives `#VALUE!`. Texts are compared without regard to case (`"Abc" = "aBC"` is true), in dictionary order.

## Functions

| Function | Result |
|---|---|
| `SUM(…)`, `AVERAGE(…)`, `MIN(…)`, `MAX(…)`, `COUNT(…)` | over the numbers of their inputs. An input is a value or a range (`A1:B3`, the rectangle between two addresses, in any order). In a range, texts, booleans and empty cells are skipped. An input that is not a range follows the arithmetic rule (a text gives `#VALUE!`, an empty cell counts as 0, a boolean as 1 or 0), except in `COUNT`, which counts 1 for a number and 0 for anything else. `AVERAGE` of no number at all is `#DIV/0!`; `MIN` and `MAX` of no number are 0. |
| `IF(condition, then, else)` | `then` when the condition is true, `else` otherwise. The condition is a boolean, or a number (0 is false, any other is true); a text gives `#VALUE!`. Only the chosen branch is worked out: an error in the other one does not count. |
| `AND(…)`, `OR(…)`, `NOT(x)` | on conditions as in `IF`; inputs may be ranges, where texts and empty cells are skipped |
| `ROUND(x, digits)` | `x` rounded to that many decimals, halves away from zero (`ROUND(2.5, 0)` is 3, `ROUND(-2.5, 0)` is -3); `digits` may be negative (`ROUND(1234, -2)` is 1200) |
| `ABS(x)` | the absolute value |
| `LEN(text)`, `UPPER(text)` | the length and the capitals of a value turned into text as `&` does |
| `CONCAT(…)` | its inputs joined as text; in a range, every cell that is not empty is joined, row after row |

A range is only allowed as a function's input.

## Errors

An error is one of these texts, and it spreads: an operation or a function that meets an error among its inputs gives
that error (the first one it meets, from left to right; in a range, row after row), except the branch `IF` does not
take.

| Error | When |
|---|---|
| `#DIV/0!` | a division by zero, or `AVERAGE` of no number |
| `#VALUE!` | a value of the wrong kind (see above) |
| `#REF!` | an address outside the sheet (`A0`, `A100`, `AA1`) |
| `#NAME?` | a function that does not exist, or a word that is neither a function, an address nor `TRUE`/`FALSE` |
| `#CYCLE!` | a cell whose formula needs its own value, directly or through other cells. Every cell on the loop is `#CYCLE!`, and so is every cell that needs one of them |
| `#ERROR!` | a formula that cannot be read (a missing parenthesis, an operator with nothing after it, a wrong number of inputs to a function that takes a fixed number) |

A number in the result is a plain JavaScript number; a result that is not finite (an overflow) is `#VALUE!`.
