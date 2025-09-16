const express = require('express');
const path = require('path');
const app = express();
const port = 3000;
const multer = require('multer');
const JSZip = require('jszip');
const upload = multer({ storage: multer.memoryStorage() });
const { DOMParser } = require('xmldom');
const fs = require('fs');
const sqlite3 = require('sqlite3');

function isInternetExplorer(req) {
	const userAgent = req.headers['user-agent'];
	return /MSIE|Trident/.test(userAgent);
}
const logFilePath = path.join(__dirname, 'connection_log.txt');

app.use((req, res, next) => {
	// 获取客户端 IP 地址
	const clientIP = req.ip;
	// 获取当前时间
	const currentTime = new Date().toISOString();
	const currrentPath = req.path;
	// 日志信息
	const logMessage = `IP: ${clientIP}, Time: ${currentTime}, Path: ${currrentPath}\n `;
	console.log(logMessage);
	// 将日志信息追加到文件
	fs.appendFile(logFilePath, logMessage, (err) => {
		if (err) {
			console.error('记录日志时出错:', err);
		}
	});
	next();
});
app.use((req, res, next) => {
	if (isInternetExplorer(req)) {
		// 如果是IE浏览器，则返回适合IE的页面
		req.isIE = true;
	} else {
		// 否则认为是现代浏览器
		req.isIE = false;
	}
	next();
});

app.get('/', (req, res) => {
	if (req.isIE) {
		res.sendFile(path.join(__dirname, 'ie-pages', 'index.html'));
	} else {
		res.sendFile(path.join(__dirname, 'build', 'index.html'));
		// res.sendFile(path.join(__dirname, 'excel', 'Home.html'));
	}
});

app.get('/doc', (req, res) => {
	res.sendFile(path.join(__dirname, 'excel', 'doc.html'));
});

app.post('/api/upload', upload.single('file'), async (req, res) => {
	try {
		if (!req.file) {
			return res.status(400).json({
				error: '未提供文件'
			});
		}
		const fileBuffer = req.file.buffer;
		const zip = await JSZip.loadAsync(fileBuffer);
		let allTextList = [];
		let textStr = '';

		// 筛选出 ppt/slides/ 目录下的 XML 文件
		let slideFiles = Object.keys(zip.files).filter(fileName =>
			fileName.startsWith('ppt/slides/') && fileName.endsWith('.xml')
		);
		// 按文件名中的数字排序
		slideFiles.sort((a, b) => {
			const numA = parseInt(a.match(/(\d+)/)?.[1] || 0, 10);
			const numB = parseInt(b.match(/(\d+)/)?.[1] || 0, 10);
			return numA - numB;
		});
		// 遍历排序后的文件
		for (const fileName of slideFiles) {
			try {
				const fileData = zip.files[fileName];
				const content = await fileData.async('text');
				const parser = new DOMParser();
				const xmlDoc = parser.parseFromString(content, "text/xml");
				// 检查是否解析出错
				if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
					console.error(`解析文件 ${fileName} 时出错:`, xmlDoc.getElementsByTagName("parsererror")[0].textContent);
					return;
				}
				const anamespaceURI = "http://schemas.openxmlformats.org/drawingml/2006/main";
				const pnamespaceURI = "http://schemas.openxmlformats.org/presentationml/2006/main";
				// 获取文档中所有的 <p:txBody> 元素
				const txBodyElements = xmlDoc.getElementsByTagNameNS(pnamespaceURI, "txBody");
				// 遍历每个 <p:txBody>
				for (let i = 0; i < txBodyElements.length; i++) {
					const txBody = txBodyElements[i];
					let currentText = '';
					const tElements = txBody.getElementsByTagNameNS(anamespaceURI, "t");
					// 合并当前 txBody 下的所有 <a:t> 内容
					for (let j = 0; j < tElements.length; j++) {
						currentText += tElements[j].textContent || '';
					}
					// 如果有内容才加入结果数组
					if (currentText.trim()) {
						textStr += currentText.trim();
					}
				}
				const tabelElements = xmlDoc.getElementsByTagNameNS(anamespaceURI, "tbl");
				for (let i = 0; i < tabelElements.length; i++) {
					const tbl = tabelElements[i];
					const trElements = tbl.getElementsByTagNameNS(anamespaceURI, "tr");
					for (let j = 0; j < trElements.length; j++) {
						const tr = trElements[j];
						const tcElements = tr.getElementsByTagNameNS(anamespaceURI, "tc");
						for (let k = 0; k < tcElements.length; k++) {
							const tc = tcElements[k];
							const txBodyElements = tc.getElementsByTagNameNS(anamespaceURI, "txBody");
							textStr += "|";
							for (let i = 0; i < txBodyElements.length; i++) {
								const txBody = txBodyElements[i];
								let currentText = '';
								const tElements = txBody.getElementsByTagNameNS(anamespaceURI, "t");
								for (let j = 0; j < tElements.length; j++) {
									currentText += tElements[j].textContent || '';
								}
								// 如果有内容才加入结果数组
								if (currentText.trim()) {
									textStr += currentText.trim();
								}
							}
						}
						textStr += "|\n";
					}
				}
				if (textStr.length > 2000) {
					allTextList.push(textStr);
					textStr = '';
				}
			}
			catch (err) {
				console.error(`读取文件 ${fileName} 时出错:`, err);
			}
		}

		if (textStr.length) {
			allTextList.push(textStr);
		}
		res.json({
			content: allTextList
		});
	} catch (error) {
		console.error('处理文件时出错:', error);
		res.status(500).json({
			error: '处理文件时出错'
		});
	}
});

app.get('/connect', (req, res) => {
	res.sendFile(path.join(__dirname, 'excel', 'connect.html'));
});
app.use(express.json({ limit: '1mb' }));
var data_list = {};
app.post('/ppt', (req, res) => {
	const receivedString = req.body;
	if (receivedString.code) {
		data_list[receivedString.code] = receivedString.data;
	}
	console.log(data_list);
	res.status(200).json({
		status: 'success',
	});
});

app.get('/word', (req, res) => {
	const code = req.query.code;
	if (data_list[code]) {
		res.status(200).json({
			status: 'success',
			data: data_list[code]
		});
		console.log(data_list);
	} else {
		res.status(404).json({
			status: 'failed',
			data: 'not found'
		});
	}
});
app.post('/api/chat', async (req, res) => {
	try {
		const llm_path = req.body.llm_path;
		const api_key = req.body.api_key;
		const llm_model = req.body.llm_model;
		const messageHistory = req.body.history;
		if (!llm_path || !llm_model) {
			return res.json({
				code: 0,
				error: '缺少必需参数: 接口路径 或 模型选择'
			});
		}
		const decoder = new TextDecoder();
		let response;
		try {
			response = await fetch(llm_path, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${api_key}`,
				},
				body: JSON.stringify({
					model: llm_model,
					stream: true,
					messages: messageHistory,
				}),
			});
		} catch (fetchError) {
			console.error('无法连接到LLM服务:', fetchError);
			return res.json({
				code: 0,
				error: '无法连接到LLM服务',
				message: fetchError.message,
				details: '请检查LLM服务地址是否正确且可访问'
			});
		}
		if (response.ok) {
			const reader = response.body.getReader();
			while (true) {
				const {
					done,
					value
				} = await reader.read();
				if (done) { res.end(); break; }
				let chunk = decoder.decode(value, {
					stream: true,
				});
				if (chunk.includes("data: ")) {
					chunk = chunk.replace(/.*data: /s, "");
				}
				try {
					const jsonResponse = JSON.parse(chunk.trim());
					let contents = "";
					if (jsonResponse.choices) {
						contents = jsonResponse.choices[0].delta.content;
					} else {
						contents = jsonResponse.message.content;
					}
					if (contents) {
						res.write(JSON.stringify({ code: 1, content: contents }));
					}
				} catch (e) { console.warn('JSON解析错误:', e.message);}
			}
		} else {
			console.error("Error:", response.statusText);
			return res.json({code:0,error:'api_key 或 模型选择错误'})
		}
	} catch (error) {
		console.error("Request failed", error);
		res.write(JSON.stringify({ code: 0, error: '服务器内部错误' }));
	}
});

app.post('/api/save-config', async (req, res) => {
	console.log(req.body);
});
let n = Math.random();
setInterval(() => { n = Math.random(); }, 1000);

// 设置静态资源目录
app.use(express.static(path.join(__dirname, 'build')));
app.use(express.static(path.join(__dirname, 'excel')));
app.use(express.static(path.join(__dirname, 'ie-pages')));
app.use('/Scripts', express.static(path.join(__dirname, 'Scripts')));
app.use((req, res) => {
	res.status(404).send('对不起，找不到您请求的页面');
});


app.listen(port, () => {
	console.log(`服务器运行在 http://localhost:${port}`);
});