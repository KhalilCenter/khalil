Add-Type -AssemblyName System.Drawing

$srcBitmap = [System.Drawing.Bitmap]::FromFile((Join-Path $PSScriptRoot "picture.png"))
$srcW = $srcBitmap.Width
$srcH = $srcBitmap.Height

# ---- البحث عن حدود المحتوى (إزالة الهوامش البيضاء حول الشعار) ----
$minX = $srcW; $minY = $srcH; $maxX = 0; $maxY = 0
$step = 4
for ($y = 0; $y -lt $srcH; $y += $step) {
  for ($x = 0; $x -lt $srcW; $x += $step) {
    $c = $srcBitmap.GetPixel($x, $y)
    # نعتبر البكسل "محتوى" إذا كانت غير أبيض بشكل واضح
    if ($c.A -gt 30 -and ($c.R -lt 235 -or $c.G -lt 235 -or $c.B -lt 235)) {
      if ($x -lt $minX) { $minX = $x }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}

if ($maxX -le $minX -or $maxY -le $minY) {
  $minX = 0; $minY = 0; $maxX = $srcW - 1; $maxY = $srcH - 1
}

# هامش صغير إضافي حول المحتوى لضمان عدم قص الحروف
$markPad = [int]([Math]::Max($srcW, $srcH) * 0.01)
$minX = [Math]::Max(0, $minX - $markPad)
$minY = [Math]::Max(0, $minY - $markPad)
$maxX = [Math]::Min($srcW - 1, $maxX + $markPad)
$maxY = [Math]::Min($srcH - 1, $maxY + $markPad)

$cropW = $maxX - $minX + 1
$cropH = $maxY - $minY + 1
Write-Output "content bbox: $minX,$minY -> $cropW x $cropH"

$contentRect = [System.Drawing.Rectangle]::new($minX, $minY, $cropW, $cropH)

function New-Canvas([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::White)
  return @{ Bmp = $bmp; G = $g }
}

function Set-RoundedRect($path, [int]$x, [int]$y, [int]$w, [int]$h, [int]$r) {
  $d = 2 * $r
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
}

foreach ($spec in @(
  @{ Size = 192; Name = "icon-192.png"; Maskable = $false },
  @{ Size = 512; Name = "icon-512.png"; Maskable = $false },
  @{ Size = 512; Name = "icon-maskable-512.png"; Maskable = $true }
)) {
  $size = $spec.Size
  # المحتوى يملأ حوالى 82% من الأيقونة العادية، و68% للنوع الـ maskable (منطقة آمنة)
  $fillRatio = if ($spec.Maskable) { 0.68 } else { 0.82 }
  $boxSize = [int]($size * $fillRatio)

  $canvas = New-Canvas $size
  $g = $canvas.G
  $bmp = $canvas.Bmp

  $scale = [Math]::Min($boxSize / $cropW, $boxSize / $cropH)
  $dw = [int]($cropW * $scale)
  $dh = [int]($cropH * $scale)
  $dx = [int](($size - $dw) / 2)
  $dy = [int](($size - $dh) / 2)

  if ($spec.Maskable) {
    $g.DrawImage($srcBitmap, [System.Drawing.Rectangle]::new($dx, $dy, $dw, $dh), $contentRect, [System.Drawing.GraphicsUnit]::Pixel)
  } else {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $radius = [int]($size * 0.2)
    Set-RoundedRect $path 0 0 $size $size $radius
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g.FillPath($brush, $path)
    $brush.Dispose()
    $g.SetClip($path)
    $g.DrawImage($srcBitmap, [System.Drawing.Rectangle]::new($dx, $dy, $dw, $dh), $contentRect, [System.Drawing.GraphicsUnit]::Pixel)
    $g.ResetClip()
    $path.Dispose()
  }

  $out = Join-Path $PSScriptRoot $spec.Name
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "saved $($spec.Name)"
}

$srcBitmap.Dispose()
Write-Output "done"
