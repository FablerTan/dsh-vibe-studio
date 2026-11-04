import { type App, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';

interface <className>Settings {
	greeting: string;
}

const DEFAULT_SETTINGS: <className>Settings = {
	greeting: 'Hello from <displayName>',
};

/**
 * <displayName> 入口。
 *
 * 组合根：只做注册与装配（命令 / ribbon / 状态栏 / 设置页），业务逻辑按域拆到 src/ 下的其它文件。
 */
export default class <className> extends Plugin {
	settings: <className>Settings = DEFAULT_SETTINGS;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.addRibbonIcon('dice', 'Say hello', () => {
			new Notice(this.settings.greeting);
		});

		this.addCommand({
			id: 'say-hello',
			name: 'Say hello',
			callback: () => {
				new Notice(this.settings.greeting);
			},
		});

		this.addSettingTab(new <className>SettingTab(this.app, this));
	}

	async loadSettings(): Promise<void> {
		const stored = (await this.loadData()) as Partial<<className>Settings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, stored);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

class <className>SettingTab extends PluginSettingTab {
	private readonly plugin: <className>;

	constructor(app: App, plugin: <className>) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName('问候语')
			.setDesc('命令里显示的文字')
			.addText((text) =>
				text.setValue(this.plugin.settings.greeting).onChange(async (value) => {
					this.plugin.settings.greeting = value;
					await this.plugin.saveSettings();
				}),
			);
	}
}
