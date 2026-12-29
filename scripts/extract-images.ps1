$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing

$docxPath = 'D:\serein\Desktop\软件\船舶辅机\船舶辅机复习题-2026.docx'
$root = 'D:\serein\Desktop\软件\船舶辅机\marine-aux-pwa'
$diagDir = "$root\public\diagrams"
$iconDir = "$root\public\icons"
New-Item -ItemType Directory -Force -Path $diagDir, $iconDir | Out-Null

$zip = [System.IO.Compression.ZipFile]::OpenRead($docxPath)

$mapping = @{
    'word/media/image1.jpeg'  = 'sys-1.png'
    'word/media/image2.tiff'  = 'sys-2.png'
    'word/media/image3.tif'   = 'sys-3.png'
    'word/media/image4.png'   = 'sys-4.png'
    'word/media/image5.tiff'  = 'sys-5.png'
    'word/media/image6.tiff'  = 'sys-6.png'
    'word/media/image7.emf'   = 'sys-7.png'
    'word/media/image8.tiff'  = 'sa-1.png'
    'word/media/image9.png'   = 'sa-2.png'
    'word/media/image10.tiff' = 'sa-3.png'
    'word/media/image11.tiff' = 'sa-4.png'
    'word/media/image12.tiff' = 'sa-5.png'
    'word/media/image13.tiff' = 'sa-7.png'
}

foreach ($kv in $mapping.GetEnumerator()) {
    $entry = $zip.GetEntry($kv.Key)
    if (-not $entry) { throw "Missing media entry: $($kv.Key)" }
    $ms = New-Object System.IO.MemoryStream
    $es = $entry.Open(); $es.CopyTo($ms); $es.Close(); $ms.Position = 0
    $srcImg = [System.Drawing.Image]::FromStream($ms)

    $maxSide = 1600
    $w = $srcImg.Width
    $h = $srcImg.Height
    if ($w -gt $maxSide -or $h -gt $maxSide) {
        $scale = [Math]::Min($maxSide / $w, $maxSide / $h)
        $w = [int][Math]::Round($w * $scale)
        $h = [int][Math]::Round($h * $scale)
    }

    # Paint onto opaque white canvas so dark-mode UI never hides black engineering lines
    $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::White)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($srcImg, 0, 0, $w, $h)
    $g.Dispose()
    $srcImg.Dispose()
    $ms.Dispose()

    $outFile = Join-Path $diagDir $kv.Value
    $bmp.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $fi = Get-Item -LiteralPath $outFile
    Write-Output ("Converted {0} -> {1} ({2}x{3}, {4} bytes)" -f $kv.Key, $kv.Value, $w, $h, $fi.Length)
}
$zip.Dispose()

# Generate Deep-Sea Marine Icons (helm / compass + anchor wave motif)
function Save-MarineIcon([int]$size, [string]$outPath) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality

    $s = $size / 108.0
    $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        [System.Drawing.PointF]::new(0, 0),
        [System.Drawing.PointF]::new($size, $size),
        [System.Drawing.Color]::FromArgb(255, 10, 46, 77),
        [System.Drawing.Color]::FromArgb(255, 13, 115, 119)
    )
    $g.FillRectangle($bgBrush, $rect)
    $bgBrush.Dispose()

    # Outer helm ring
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(230, 255, 255, 255), [float](5.5 * $s))
    $g.DrawEllipse($ringPen, [float](24 * $s), [float](24 * $s), [float](60 * $s), [float](60 * $s))
    $ringPen.Dispose()

    # 8 spokes of ship helm
    $spokePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 103, 232, 249), [float](4 * $s))
    $spokePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $spokePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $cx = 54.0 * $s
    $cy = 54.0 * $s
    for ($i = 0; $i -lt 8; $i++) {
        $ang = $i * [Math]::PI / 4.0
        $x1 = [float]($cx + [Math]::Cos($ang) * 11 * $s)
        $y1 = [float]($cy + [Math]::Sin($ang) * 11 * $s)
        $x2 = [float]($cx + [Math]::Cos($ang) * 37 * $s)
        $y2 = [float]($cy + [Math]::Sin($ang) * 37 * $s)
        $g.DrawLine($spokePen, $x1, $y1, $x2, $y2)
    }
    $spokePen.Dispose()

    # Center hub + cyan glow
    $hubBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 20, 184, 166))
    $g.FillEllipse($hubBrush, [float](42 * $s), [float](42 * $s), [float](24 * $s), [float](24 * $s))
    $hubBrush.Dispose()

    $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g.FillEllipse($dotBrush, [float](48 * $s), [float](48 * $s), [float](12 * $s), [float](12 * $s))
    $dotBrush.Dispose()

    $g.Dispose()
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "Generated icon: $outPath ($size x $size)"
}

Save-MarineIcon 180 "$iconDir\icon-180.png"
Save-MarineIcon 192 "$iconDir\icon-192.png"
Save-MarineIcon 512 "$iconDir\icon-512.png"
