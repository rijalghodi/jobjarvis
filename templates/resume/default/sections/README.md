Files in this folder are passed through verbatim — they are not templated.

`main.tex` can `\input{sections/whatever.tex}` to split a long template up. A
section file that needs data gets it from a macro `main.tex` defines first, e.g.

    % main.tex
    \newcommand{\candidatename}{\VAR{ resume.basics.name }}
    \input{sections/header.tex}
