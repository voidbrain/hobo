# Make the e2e browser job a required check (F-017-T03)

## 1. On your Mac, any folder

```
gh api -X POST repos/voidbrain/hobo/branches/main/protection/required_status_checks/contexts -f 'contexts[]=e2e'
```

Expected: the reply lists "check" and "e2e"

## 2. Look

Look at: the next Hobo PR's merge box

Expected: "e2e" shows as Required next to "check"
