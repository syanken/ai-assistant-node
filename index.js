const express = require('express');
const path = require('path');
const app = express();
const port = 3000;
const multer = require('multer');
const { PDFDict, PDFDocument, PDFName, PDFHexString, PDFString } = require('pdf-lib');
const sharp = require('sharp');

const { execFile } = require('child_process');
const JSZip = require('jszip');
const upload = multer({
	storage: multer.memoryStorage()
});
const {
	DOMParser,
	XMLSerializer
} = require('xmldom');
const fs = require('fs');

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



// 路由返回 HTML 文件
app.get('/', (req, res) => {
	//res.writeHead(200, {
	// 设置内容类型为 HTML，并指定字符集为 UTF-8，这样中文不会乱码
	//'Content-Type': 'text/html; charset=utf-8'
	// });
	//res.end("<h1>维护中，请联系管理员。</h1>");
	console.log('维护');
	//return;
	if (req.isIE) {
		// 返回适合IE浏览器的页面
		res.sendFile(path.join(__dirname, 'ie-pages', 'index.html'));
	} else {
		// 返回适合现代浏览器的页面
		res.sendFile(path.join(__dirname, 'excel', 'Home.html'));

	}

});


app.get('/about', (req, res) => {
	res.send('关于我们');
});

app.get('/doc', (req, res) => {
	res.sendFile(path.join(__dirname, 'excel', 'doc.html'));
});

app.post('/upload', upload.single('file'), async (req, res) => {
	try {
		if (!req.file) {
			return res.status(400).json({
				error: '未提供文件'
			});
		}

		const fileBuffer = req.file.buffer;
		const zip = await JSZip.loadAsync(fileBuffer);
		// const allParagraphs = [];
		var alltext = '';
		const xmlFilePromises = [];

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
		var index = 0;
		// 遍历排序后的文件
		slideFiles.forEach(fileName => {
			const currentIndex = ++index;
			const fileData = zip.files[fileName];

			const promise = fileData.async('text').then(content => {
				const parser = new DOMParser();
				const xmlDoc = parser.parseFromString(content, "text/xml");

				// 检查是否解析出错
				if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
					console.error(`解析文件 ${fileName} 时出错:`, xmlDoc.getElementsByTagName("parsererror")[0].textContent);
					return;
				}
				const anamespaceURI = "http://schemas.openxmlformats.org/drawingml/2006/main";
				const pnamespaceURI = "http://schemas.openxmlformats.org/presentationml/2006/main";
				const wnamespaceURI = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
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
						// allParagraphs.push(currentText.trim());
						alltext += currentText.trim();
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
							alltext +="|";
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
									// allParagraphs.push(currentText.trim());
									alltext += currentText.trim();
								}

							}
							
						}
						alltext +="|\n";
					}
				}
				//console.log(`文件 ${fileName} 中提取了 ${txBodyElements.length} 个 <p:txBody>`);
				alltext +="/*结束一页幻灯片*/";
				if(currentIndex%10 == 0){
					alltext +="/*10页分割*/";
				}
			}).catch(err => {
				console.error(`读取文件 ${fileName} 时出错:`, err);
			});

			xmlFilePromises.push(promise);
		});

		await Promise.all(xmlFilePromises);

		res.json({
			// content: allParagraphs
			content: alltext
		});
	} catch (error) {
		console.error('处理文件时出错:', error);
		res.status(500).json({
			error: '处理文件时出错'
		});
	}
});

app.post('/testapi/upload', upload.single('file'), async (req, res) => {
	try {
		if (!req.file) {
			return res.status(400).json({
				error: '未提供文件'
			});
		}

		const fileBuffer = req.file.buffer;
		const zip = await JSZip.loadAsync(fileBuffer);
		const allParagraphs = [];
		const xmlFilePromises = [];
		let Ooxml_str = ''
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
		slideFiles.forEach(fileName => {
			const fileData = zip.files[fileName];
			console.log(fileName);
			const promise = fileData.async('text').then(content => {
				const parser = new DOMParser();
				const xmlDoc = parser.parseFromString(content, "text/xml");

				// 检查是否解析出错
				if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
					console.error(`解析文件 ${fileName} 时出错:`, xmlDoc.getElementsByTagName("parsererror")[0].textContent);
					return;
				}
				const anamespaceURI = "http://schemas.openxmlformats.org/drawingml/2006/main";
				const pnamespaceURI = "http://schemas.openxmlformats.org/presentationml/2006/main";
				const wnamespaceURI = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
				// 获取文档中所有的 <a:p> 元素
				const pElements = xmlDoc.getElementsByTagNameNS(anamespaceURI, "p");

				//                // 遍历每个 <a:p>
				//                for (let i = 0; i < pElements.length; i++) {
				//                    const pElement = pElements[i];
				//                    const rElements = pElement.getElementsByTagNameNS(anamespaceURI, 'r');
				//
				//                    let currentOoxml_str = '';
				//                    const serializer = new XMLSerializer();
				//
				//                    for (let j = 0; j < rElements.length; j++) {
				//                        let xmlStr = serializer.serializeToString(rElements[j]);
				//                        // 替换 a: 命名空间为 w:
				//                        xmlStr = xmlStr.replace(/<(\/?)a:/g, '<$1w:');
				//                        currentOoxml_str += xmlStr;
				//                    }
				//                    Ooxml_str += currentOoxml_str;
				//                }
				function escapeHtml(unsafe) {
					return unsafe
						.replace(/&/g, "&amp;")
						.replace(/</g, "&lt;")
						.replace(/>/g, "&gt;")
						.replace(/"/g, "&quot;")
						.replace(/'/g, "&#039;");
				}
				for (let i = 0; i < pElements.length; i++) {
					const pElement = pElements[i];
					const rElements = pElement.getElementsByTagNameNS(anamespaceURI, 'r');
					let currentOoxml_str = '';
					// 遍历每个 <a:r>
					for (let j = 0; j < rElements.length; j++) {
						const rElement = rElements[j];
						let szValue = '';
						let typefaceValue = '';
						let tValue = '';

						// 提取 <a:rPr> 里 sz 的值
						const rPrElement = rElement.getElementsByTagNameNS(anamespaceURI, 'rPr')[0];
						if (rPrElement) {
							szValue = rPrElement.getAttribute('sz') / 50 || '';
						}

						// 提取 <a:latin> 的 typeface 值
						const latinElement = rElement.getElementsByTagNameNS(anamespaceURI, 'latin')[0];
						if (latinElement) {
							typefaceValue = latinElement.getAttribute('typeface') || '';
						}

						// 提取 <a:t> 的值
						const tElement = rElement.getElementsByTagNameNS(anamespaceURI, 't')[0];
						if (tElement) {
							tValue = tElement.textContent || '';
						}

						// 将提取的值添加到结果字符串中
						// if (szValue || typefaceValue || tValue) {
						// 	currentOoxml_str += `<w:r>
						//     <w:rPr>
						//     <w:rFonts w:cs="${typefaceValue}" w:hAnsi="${typefaceValue}" w:eastAsia="${typefaceValue}" w:ascii="${typefaceValue}"/>
						//     <w:sz w:val="${szValue}"/>
						//     </w:rPr>
						//     <w:t>${escapeHtml(tValue)}</w:t>
						//     </w:r>`;
						// }
						if (szValue || typefaceValue || tValue) {
							currentOoxml_str += `<w:r><w:t>${escapeHtml(tValue)}</w:t>
							    </w:r>`;
						}
					}
					if (currentOoxml_str) {
						Ooxml_str += '<w:p>' + currentOoxml_str + '</w:p>';
					}

				}
				Ooxml_str += `<w:br w:type="page"/>`;
				// 获取文档中所有的 <p:txBody> 元素
				const txBodyElements = xmlDoc.getElementsByTagNameNS(pnamespaceURI, "txBody");
				// 遍历每个 <p:txBody>
				//                for (let i = 0; i < txBodyElements.length; i++) {
				//                    const txBody = txBodyElements[i];
				//
				//                    let currentText = '';
				//                    const tElements = txBody.getElementsByTagNameNS(anamespaceURI, "t");
				//
				//                    // 合并当前 txBody 下的所有 <a:t> 内容
				//                    for (let j = 0; j < tElements.length; j++) {
				//                        currentText += tElements[j].textContent || '';
				//                    }
				//
				//                    // 如果有内容才加入结果数组
				//                    if (currentText.trim()) {
				//                        allParagraphs.push(currentText.trim());
				//                    }
				//                }

				//console.log(`文件 ${fileName} 中提取了 ${txBodyElements.length} 个 <p:txBody>`);
			}).catch(err => {
				console.error(`读取文件 ${fileName} 时出错:`, err);
			});

			xmlFilePromises.push(promise); // 收集所有的 Promise

		});

		await Promise.all(xmlFilePromises); // 等待所有文件处理完成

		res.json({
			content: Ooxml_str
		});
	} catch (error) {
		console.error('处理文件时出错:', error);
		res.status(500).json({
			error: '处理文件时出错'
		});
	}
})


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
		// delete data_list[code];
		console.log(data_list);
	} else {
		res.status(404).json({
			status: 'failed',
			data: 'not found'
		});
	}
});
app.post('/api/v1/test/compresspdf', upload.array('pdfs'), async (req, res) => {
	try {
		const files = req.files;
		if (!files || files.length === 0) {
			return res.status(400).json({ error: '未提供 PDF 文件' });
		}

		const zip = new JSZip();

		for (const file of files) {
			if (file.mimetype !== 'application/pdf') {
				return res.status(400).json({ error: '请上传 PDF 文件' });
			}

			// 加载原始 PDF 文档
			const originalPdfDoc = await PDFDocument.load(file.buffer);
			const compressedPdfDoc = await PDFDocument.create();

			// 拷贝所有页面
			const pages = await compressedPdfDoc.copyPages(originalPdfDoc, originalPdfDoc.getPageIndices())
			pages.forEach(p => compressedPdfDoc.addPage(p));

			// 获取资源字典，先检查是否存在
			const resourcesRef = compressedPdfDoc.catalog.lookupMaybe(PDFName.of('Resources'));
			if (resourcesRef) {
				const resources = compressedPdfDoc.resolve(resourcesRef).asDict();
				const xObjectsRef = resources.lookupMaybe(PDFName.of('XObject'));
				if (xObjectsRef) {
					const xObjects = compressedPdfDoc.resolve(xObjectsRef).asDict();

					// 遍历每个 XObject（图像）
					// xObjects.forEach((key, valueRef) => {
					//     const xObj = compressedPdfDoc.resolve(valueRef);

					//     if (xObj instanceof PDFStream) {
					//         const dict = xObj.dict;
					//         const subtype = dict.get(PDFName.of('Subtype'));

					//         if (subtype === PDFName.of('Image')) {
					//             const imageBytes = xObj.contents;

					//             let compressedImageBytes;
					//             const filter = dict.get(PDFName.of('Filter'));

					//             // 判断图像类型并压缩
					//             if (filter === PDFName.of('DCTDecode')) {
					//                 // JPEG 压缩
					//                 compressedImageBytes = sharp(imageBytes)
					//                     .jpeg({ quality: 70 })
					//                     .toBufferSync();
					//             } else if (
					//                 filter === PDFName.of('FlateDecode') ||
					//                 filter === PDFName.of('LZWDecode')
					//             ) {
					//                 // PNG 或无损压缩图像
					//                 compressedImageBytes = sharp(imageBytes)
					//                     .png({ compressionLevel: 9, quality: 80 })
					//                     .toBufferSync();
					//             } else {
					//                 // 不支持的图像格式，跳过
					//                 return;
					//             }

					//             // 替换图像内容和长度
					//             xObj.contents = compressedImageBytes;
					//             dict.set(PDFName.of('Length'), PDFHexString.fromNumber(compressedImageBytes.length));
					//         }
					//     }
					// });
					const keysToDelete = [];

					// 第一步：收集要删除的图片键
					xObjects.forEach((key, valueRef) => {
						const xObj = compressedPdfDoc.resolve(valueRef);
						if (xObj instanceof PDFStream &&
							xObj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')) {
							keysToDelete.push(key);
						}
					});

					// 第二步：遍历所有页面删除图片绘制指令
					for (let i = 0; i < compressedPdfDoc.getPageCount(); i++) {
						const page = compressedPdfDoc.getPage(i);
						const contentStream = page.node.ContentStream();
						const content = contentStream.getContentsString();

						// 使用正则表达式删除所有图片绘制指令（/Im1 Do 格式）
						let newContent = content;
						keysToDelete.forEach(key => {
							const imgName = `/${key.toString()}`;
							newContent = newContent.replace(new RegExp(`${imgName}\\s+Do`, 'g'), '');
						});

						// 更新页面内容流
						contentStream.updateContent(PDFString.of(newContent));
					}

					// 第三步：从XObject字典删除图片引用
					keysToDelete.forEach(key => xObjects.delete(key));
				}
			}

			// 保存压缩后的 PDF
			const compressedPdfBytes = await compressedPdfDoc.save();
			const compressedFileName = `compressed_${file.originalname}`;
			zip.file(compressedFileName, compressedPdfBytes);
		}

		// 生成 ZIP 并返回
		const zipContent = await zip.generateAsync({ type: 'nodebuffer' });

		res.setHeader('Content-Type', 'application/zip');
		res.setHeader('Content-Disposition', 'attachment; filename=compressed_pdfs.zip');
		res.send(zipContent);

	} catch (error) {
		console.error('处理文件时出错:', error);
		res.status(500).json({ error: '处理文件时出错' });
	}
});

app.post('/api/v1/test/python', upload.array('pdfs'), async (req, res) => {
	if (!req.files) {
		return res.status(400).send('未上传文件');
	}

	// 获取上传的 Buffer
	const buffer = req.files[0].buffer;
	console.log(buffer.length);
	const child = execFile('python', ['excel/compress_pdfimage.py'], { maxBuffer: 100 * 1024 * 1024 }, (error, stdout, stderr) => {
		if (error) {
			console.error(`执行出错: ${error.message}`);
			return res.status(500).send('PDF 处理失败');
		}

		if (stderr) {
			console.warn(`Python stderr: ${stderr}`);
		}
		res.header('Content-Type', 'application/pdf');
		res.header('Content-Disposition', 'attachment; filename=processed.pdf');
		res.send(stdout);
	});
	child.stdin.write(buffer);
	child.stdin.end();

});

// 设置静态资源目录
app.use(express.static(path.join(__dirname, 'excel')));
app.use(express.static(path.join(__dirname, 'ie-pages')));

app.use((req, res, next) => {
	res.status(404).send('对不起，找不到您请求的页面');
	// 或者您可以渲染一个自定义的404页面
	// res.status(404).render('404');
});


app.listen(port, () => {
	console.log(`服务器运行在 http://localhost:${port}`);
});