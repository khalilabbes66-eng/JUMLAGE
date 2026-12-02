param(
    [Parameter(Mandatory = $true)][string]$Path,
    [ValidateSet('Workbook','Document')][string]$Kind = 'Workbook'
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Path).Path)

function Read-Xml([string]$Name) {
    $entry = $archive.GetEntry($Name)
    if ($null -eq $entry -or $entry.Length -gt 16MB) { throw 'Missing or oversized Office XML part.' }
    $settings = [Xml.XmlReaderSettings]::new()
    $settings.DtdProcessing = [Xml.DtdProcessing]::Prohibit
    $settings.XmlResolver = $null
    $settings.MaxCharactersInDocument = 16MB
    $stream = $entry.Open()
    try {
        $reader = [Xml.XmlReader]::Create($stream, $settings)
        try {
            $xml = [Xml.XmlDocument]::new()
            $xml.Load($reader)
            return $xml
        } finally { $reader.Dispose() }
    } finally { $stream.Dispose() }
}

function Read-Runs($Node) {
    ($Node.SelectNodes(".//*[local-name()='t' and not(ancestor::*[local-name()='rPh'])]") |
        ForEach-Object { $_.InnerText }) -join ''
}

try {
    if ($Kind -eq 'Document') {
        $document = Read-Xml 'word/document.xml'
        $paragraphs = @($document.SelectNodes("//*[local-name()='p']") |
            ForEach-Object { Read-Runs $_ } | Where-Object { $_.Trim() })
        ConvertTo-Json -InputObject $paragraphs -Compress
        return
    }

    $workbook = Read-Xml 'xl/workbook.xml'
    $relationships = Read-Xml 'xl/_rels/workbook.xml.rels'
    $parts = @{}
    foreach ($link in $relationships.DocumentElement.ChildNodes) {
        if ($link.LocalName -eq 'Relationship' -and $link.Type.EndsWith('/worksheet')) {
            if ($link.TargetMode -eq 'External' -or $link.Target -notmatch '^(/xl/)?worksheets/sheet[0-9]+\.xml$') {
                throw 'Unexpected workbook worksheet relationship.'
            }
            $parts[$link.Id] = if ($link.Target.StartsWith('/')) { $link.Target.Substring(1) } else { 'xl/' + $link.Target }
        }
    }
    $strings = @()
    if ($archive.GetEntry('xl/sharedStrings.xml')) {
        $strings = @((Read-Xml 'xl/sharedStrings.xml').SelectNodes("//*[local-name()='si']") | ForEach-Object { Read-Runs $_ })
    }
    $result = [ordered]@{}
    foreach ($sheet in $workbook.SelectNodes("//*[local-name()='sheets']/*[local-name()='sheet']")) {
        $rel = $sheet.GetAttribute('id', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
        $xml = Read-Xml $parts[$rel]
        $result[$sheet.name] = @(
            foreach ($row in $xml.SelectNodes("//*[local-name()='sheetData']/*[local-name()='row']")) {
                $cells = [ordered]@{}
                foreach ($cell in $row.SelectNodes("*[local-name()='c']")) {
                    if ($cell.r -notmatch '^([A-Z]+)[1-9][0-9]*$') { throw 'Unexpected cell reference.' }
                    $column = $Matches[1]
                    if ($cell.SelectSingleNode("*[local-name()='f']") -or $cell.t -eq 'e') { throw 'Formula or error cell encountered.' }
                    $raw = $cell.SelectSingleNode("*[local-name()='v']")
                    if ($cell.t -eq 'inlineStr') { $cells[$column] = Read-Runs $cell }
                    elseif ($cell.t -eq 's') {
                        if ($raw.InnerText -notmatch '^\d+$' -or [int]$raw.InnerText -ge $strings.Count) { throw 'Invalid shared string.' }
                        $cells[$column] = $strings[[int]$raw.InnerText]
                    }
                    elseif ($raw) { $cells[$column] = $raw.InnerText }
                }
                [ordered]@{ number = [int]$row.r; cells = $cells }
            }
        )
    }
    ConvertTo-Json -InputObject $result -Depth 10 -Compress
} finally {
    $archive.Dispose()
}
