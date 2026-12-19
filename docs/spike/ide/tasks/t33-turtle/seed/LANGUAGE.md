# The turtle language

`run(source, options)` runs a program and returns `{ segments, x, y, heading }`.

## The turtle

- It starts at x = 0, y = 0, heading 0, pen down, colour `black`.
- Heading 0 points up (towards +y). Headings are in degrees and grow clockwise: heading 90 points right (+x).
- Moving forward by `d` at heading `h` adds `d × sin(h)` to x and `d × cos(h)` to y.
- Each move made with the pen down adds one segment `[x1, y1, x2, y2, colour]` to `segments`, in order. A move of
  length 0 adds nothing.
- In the result, every coordinate (in `segments`, `x`, `y`) is rounded to 6 decimals, with no negative zero;
  `heading` is brought into 0 ≤ heading < 360 and rounded to 6 decimals.

## Words

Command names, procedure names and variable names are not case-sensitive (`FD`, `fd` and `Fd` are the same).
A `;` starts a comment that runs to the end of the line.

## Commands

| Command | Inputs | What it does |
|---|---|---|
| `fd` or `forward` | 1 | moves forward |
| `bk` or `back` | 1 | moves backward (the heading does not change) |
| `rt` or `right` | 1 | turns clockwise by that many degrees |
| `lt` or `left` | 1 | turns anticlockwise |
| `pu` or `penup` | 0 | lifts the pen |
| `pd` or `pendown` | 0 | lowers the pen |
| `home` | 0 | moves to 0, 0 (drawing a segment if the pen is down), then sets the heading to 0 |
| `setxy` | 2 | moves to that x and y (drawing a segment if the pen is down); the heading does not change |
| `seth` or `setheading` | 1 | sets the heading |
| `setcolor` or `setpc` | 1 quoted word | sets the colour of the segments that follow: `setcolor "red`. The colour is kept in lower case |
| `make` | 1 quoted word, 1 value | gives a variable a value: `make "side 50` |
| `repeat` | 1 value, 1 block | runs the block that many times (the count is rounded down; 0 or less runs nothing) |
| `if` | 1 condition, 1 block | runs the block when the condition is true |
| `ifelse` | 1 condition, 2 blocks | runs the first block when the condition is true, else the second |
| `stop` | 0 | leaves the procedure that is running (at the top level, ends the program) |

A block is a list of commands between `[` and `]`. Blocks nest.

## Procedures

```
to polygon :sides :length
  repeat :sides [ fd :length rt 360 / :sides ]
end
polygon 6 40
```

- `to name :input1 :input2 …` up to `end` defines a command. It takes as many inputs as it names. Definitions are only
  allowed at the top level (not inside a block or another definition).
- A procedure may be called before the place where it is defined, and may call itself.
- Its inputs are variables of that call only. A procedure does not see the inputs of the procedure that called it.

## Values

- Numbers: `10`, `2.5`, `.5`.
- `:name` is the value of a variable: first an input of the procedure that is running, else a global variable made
  with `make`.
- `make "name value`: if the procedure that is running has an input of that name, it changes that input; otherwise it
  sets a global variable.
- `repcount` is the number of the current turn of the innermost `repeat` that is running, starting at 1.
- Arithmetic: `+ - * /` with the usual precedence, left to right, and parentheses. A `-` where a value is expected is
  a negative sign (`fd -10`, `3 * -2`); after a complete value it is always a subtraction, so `setxy 10 -5` means
  `setxy (10 - 5)` and lacks an input: write `setxy 10 (-5)`.
- Functions take the ONE value that follows them (a number, a variable, `repcount`, a parenthesised expression or
  another function): `sqrt`, `abs`, `sin` and `cos` (degrees). So `sqrt 16 + 9` is 13, and `sqrt (16 + 9)` is 5.
- Comparisons: `<`, `>`, `=`, `<=`, `>=`, `<>` between two arithmetic expressions give true or false. They bind
  less tightly than arithmetic: `:n + 1 > 3 * 2` compares `:n + 1` with `6`. A condition must be a comparison.

## Errors

`run` throws an `Error` whose message CONTAINS the text below (it may say more):

| When | The message contains |
|---|---|
| a word in a command's place that is no command and no procedure | `unknown command: ` and the word in lower case |
| a variable that has no value | `unknown variable: ` and its name in lower case |
| a command or a procedure with too few inputs (the program or the block ends, or another command starts, where an input should be) | `not enough inputs to ` and the command's name in lower case, as written |
| a division by zero | `division by zero` |
| `if` or `ifelse` given a number in place of a condition | `not true or false` |
| a `[` that is never closed | `missing ]` |
| a `to` that has no `end` | `missing end` |
| more than 200 procedure calls nested in one another | `too deep` |
| more commands run than `options.maxSteps` (100000 when not given); every command run counts as one, a procedure call and a `repeat` included | `too many steps` |

Nothing is drawn by a program that fails: `run` throws, it does not return a partial result.
