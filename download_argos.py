
import argostranslate.package

print("正在获取可用翻译模型...")

try:
    packages = argostranslate.package.get_available_packages()

    package = next(
        (
            p for p in packages
            if p.from_code == "en" and p.to_code == "zh"
        ),
        None
    )

    if package is None:
        print("未找到英语 → 中文翻译模型，请检查网络或模型源。")
    else:
        print("找到英语 → 中文模型！")
        print("正在下载，请耐心等待...")

        download_path = package.download()

        print("下载完成，正在安装...")
        argostranslate.package.install_from_path(download_path)

        print("英语 → 中文离线翻译模型安装成功！")

except Exception as e:
    print("翻译模型安装失败：", e)
