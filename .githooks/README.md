# Git Hooks

`post-commit` 会在每次本地 commit 后自动执行双仓库推送：
- `git push origin <当前分支>`
- `git push github <当前分支>`

如果不需要自动推送，可以删除或注释该 hook。
