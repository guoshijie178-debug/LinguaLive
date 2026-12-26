import argostranslate.package

print("正在获取可用翻译模型...")

packages = argostranslate.package.get_available_packages()

package = next(
    p for p in packages
    if p.from_code == "en" and p.to_code == "zh"
)

print("找到英语 → 中文模型！")
print("正在下载，请耐心等待...")

download_path = package.download()

print("下载完成，正在安装...")
argostranslate.package.install_from_path(download_path)

print("英语 → 中文离线翻译模型安装成功！")