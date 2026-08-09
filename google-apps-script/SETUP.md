# Google Apps Script setup

## 1. Create / choose the destination Google Spreadsheet

Copy the ID from:

`https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit`

## 2. Set Script Property

In Apps Script:

**Project Settings -> Script Properties -> Add script property**

Name:

`SPREADSHEET_ID`

Value:

`YOUR_GOOGLE_SPREADSHEET_ID`

## 3. Deploy

Deploy -> New deployment -> Web app

- Execute as: **Me**
- Who has access: **Anyone** (or your required access policy)

Then copy the `/exec` URL and put it in Netlify:

`GOOGLE_SCRIPT_URL=<your /exec URL>`

## 4. Test

GET `/exec` should return:

`{"success":true,"service":"SIDIKBank Google Sheets Logger","version":"8.1","status":"online"}`

POST transfer payload will automatically create/use the `TRANSFER` sheet.
