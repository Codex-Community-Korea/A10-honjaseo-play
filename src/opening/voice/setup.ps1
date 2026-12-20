$ErrorActionPreference = 'Stop'
# Called only when the user opens the setup dialog. No secret in arguments or output.
try {
    Add-Type -AssemblyName PresentationFramework
    [xml]$layout = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
    Title="SECOND MAN · OpenAI API" Width="480" SizeToContent="Height"
    WindowStartupLocation="CenterScreen" ResizeMode="NoResize" Topmost="True"
    FontFamily="Malgun Gothic" FontSize="14" Background="#101821" Foreground="#ECF4F6">
  <StackPanel Margin="25">
    <TextBlock FontSize="19" FontWeight="Bold">오프닝 음성 제작용 API 키</TextBlock>
    <TextBlock Margin="0,12,0,6">이 PC의 현재 Windows 계정에 암호화해 저장합니다.</TextBlock>
    <PasswordBox Name="KeyBox" Padding="7" MaxLength="1024" />
    <TextBlock Name="Hint" Margin="0,8,0,16" Foreground="#FFBD87">저장하면 이전에 등록한 이 도구의 키를 교체합니다.</TextBlock>
    <StackPanel Orientation="Horizontal" HorizontalAlignment="Right">
      <Button IsCancel="True" Width="80" Padding="5">취소</Button>
      <Button Name="SaveKey" IsDefault="True" Margin="10,0,0,0" Width="100" Padding="5">저장</Button>
    </StackPanel>
  </StackPanel>
</Window>
'@
    $window = [Windows.Markup.XamlReader]::Load([System.Xml.XmlNodeReader]::new($layout))
    $box = $window.FindName('KeyBox')
    $window.Add_ContentRendered({ [void]$box.Focus() })
    $window.FindName('SaveKey').Add_Click({
        if ($box.Password -cnotmatch '^sk-[a-zA-Z0-9_-]{16,}$') {
            $window.FindName('Hint').Text = '공백 없이 OpenAI 프로젝트 키 전체를 입력하세요.'
            return
        }
        try {
            $protected = ConvertFrom-SecureString -SecureString $box.SecurePassword
            [Microsoft.Win32.Registry]::SetValue('HKEY_CURRENT_USER\Software\SecondMan\OpeningVoice', 'Key', $protected)
            $box.Clear()
            $window.DialogResult = $true
        } catch {
            $window.FindName('Hint').Text = '현재 Windows 계정으로 저장할 수 없습니다.'
        }
    })
    if (!$window.ShowDialog()) { exit 2 }
} catch { exit 1 }
