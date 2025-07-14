var llm_model = 'unknown';
var messageHistory = [];
var select = document.getElementById('llm-model-list');
var base_url = ''
var api_key = ''

var applyBtn = document.getElementById('apply-button');
if (applyBtn) {
    applyBtn.addEventListener('click', function () {
        llm_model = document.getElementById('llm-model-list').value;
        var modal = document.getElementById('myModal');
        if (modal) modal.style.display = 'block';
    });
}
var closeBtn = document.getElementById('closeModal');
if (closeBtn) {
    closeBtn.addEventListener('click', function () {
        var modal = document.getElementById('myModal');
        if (modal) modal.style.display = 'none';
    });
}
var pageButtons = document.querySelectorAll('.page-btn');
for (var i = 0; i < pageButtons.length; i++) {
    (function (button) { // 使用立即执行函数表达式(IIFE)来捕获循环中的当前按钮
        button.addEventListener('click', function () {
            // 移除所有按钮的激活状态
            for (var j = 0; j < pageButtons.length; j++) {
                pageButtons[j].classList.remove('active');
            }
            // 添加当前按钮的激活状态
            button.classList.add('active');
            // 获取当前按钮的data-page属性值
            var pageId = 'page' + button.getAttribute('data-page');
            // 隐藏所有页面
            var modalPages = document.querySelectorAll('.modal-page');
            for (var k = 0; k < modalPages.length; k++) {
                modalPages[k].style.display = 'none';
            }
            // 显示当前页面
            var currentPage = document.getElementById(pageId);
            if (currentPage) {
                currentPage.style.display = 'block';
            }
        });
    })(pageButtons[i]); // 立即执行函数，传入当前按钮
}
document.getElementById('send-button').addEventListener('click', function () {
    var messageInput = document.getElementById('message-input');
    var messageText = messageInput.value.trim();
    // 以下代码保持注释状态，因为不清楚是否需要启用
    // if (messageText === null) {
    //     return;
    // }
    // if (ip_address.length === 0) {
    //     return;
    // }
    // if ((ip_address !== 'localhost') && (isValidIPv4Address(ip_address) === false) && (isValidIPv6Address(ip_address) === false)) {
    //     return;
    // }
    var messageContainer = document.createElement('div');
    messageContainer.className = 'message sent';
    var messageTextContainer = document.createElement('div');
    messageTextContainer.className = 'message-text';
    messageTextContainer.textContent = messageText;
    messageContainer.appendChild(messageTextContainer);
    document.querySelector('.chat-messages').appendChild(messageContainer);
    messageInput.value = '';
    messageInput.focus();
    var chatMessages = document.querySelector('.chat-messages');
    chatMessages.scrollTop = chatMessages.scrollHeight;
    var receivedMessageContainer = document.createElement('div');
    receivedMessageContainer.className = 'message received';
    var receivedIconContainer = document.createElement('div');
    receivedIconContainer.className = 'icon';
    receivedIconContainer.style.backgroundImage = 'url(https://cdn.deepseek.com/chat/icon.png)';
    var receivedMessageTextContainer = document.createElement('div');
    receivedMessageTextContainer.className = 'message-text';
    receivedMessageContainer.appendChild(receivedIconContainer);
    receivedMessageContainer.appendChild(receivedMessageTextContainer);
    document.querySelector('.chat-messages').appendChild(receivedMessageContainer);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    send_message(receivedMessageTextContainer, messageText);
});

function send_message(receivedMessageTextContainer, messageText) {
    var page1 = document.getElementById("page1");
    var page2 = document.getElementById("page2");
    var chatMessages = document.querySelector(".chat-messages");
    var decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null; // 检查TextDecoder是否支持
    var fullMessage = "";
    var inCode = false;
    var codeDiv = null;
    var lastPTag = null;
    var language = "";
    var languageEntered = false;
    var languageDiv = null;
    if (window.getComputedStyle(page1).display !== "none") {
        llm_model = select.value;
        path = document.getElementById("local_path").value;
    } else if (window.getComputedStyle(page2).display !== "none") {
        llm_model = document.getElementById("llm-model-input").value;
        path = document.getElementById("llm_path").value;
    }
    var apiKey = document.getElementById("api_key").value;
    {
        try {
            // 调用 C# 方法获取数据（同步）
            const data = window.external.GetData();
            messageText = data + messageText;
            console.log("同步");
            console.log(data);
            // 异步调用（通过回调）
            window.external.GetDataAsync("jsCallback");
        } catch (e) {
            //  alert("错误: " + e.message);
        }
    }

    // C# 异步回调的 JavaScript 函数
    function jsCallback(data) {
        console.log("异步回调");
        console.log(data);
    }
    messageHistory.push({
        role: "user",
        content: messageText,
    });

    var xhr = new XMLHttpRequest();
    xhr.open("POST", path, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("Authorization", "Bearer " + apiKey);
    var fullMessage = "";
    var buffer = "";
    var chatMessages = document.querySelector(".chat-messages");
    var line = '';
    // 监听进度事件，实现流式输出
    xhr.onprogress = function (event) {
        if (event.lengthComputable) {
            // 数据长度可计算
        }
        var newData = xhr.responseText.slice(buffer.length);
        buffer = xhr.responseText;

        var chunks = newData.split("\n");
        for (var i = 0; i < chunks.length; i++) {
            var chunk = chunks[i];
            chunk = chunk.replace(/.*data: [\s\S]*?/, "");
            if (chunk) {
                try {
                    var jsonResponse = JSON.parse(chunk.trim());
                    var contents = "";
                    if (jsonResponse.choices) {
                        contents = jsonResponse.choices[0].delta.content;
                    } else {
                        contents = jsonResponse.message.content;
                    }
                    if (contents) {
                        for (var j = 0; j < contents.length; j++) {
                            var content = contents[j];
                            var isNewLine = content.substr ? content.substr(-1) === "\n" : content.endsWith("\n");

                            fullMessage += content;
                            line += content;

                            // 替换 includes 为 indexOf
                            if (line.indexOf("```") !== -1) {
                                if (!inCode) {
                                    line = "";
                                    inCode = true;
                                    newPreTag = document.createElement("pre");
                                    var copyBtn = document.createElement("button");
                                    copyBtn.textContent = "Copy";
                                    copyBtn.className = "copy-button";
                                    var languageAndCopyButton = document.createElement("div");
                                    languageDiv = document.createElement("div");
                                    codeDiv = document.createElement("code");

                                    (function (currentCodeDiv) {
                                        copyBtn.addEventListener("click", function () {
                                            // 处理 IE 的复制功能
                                            var tempTextArea = document.createElement("textarea");
                                            tempTextArea.value = currentCodeDiv.textContent;
                                            document.body.appendChild(tempTextArea);
                                            tempTextArea.select();
                                            document.execCommand("copy");
                                            document.body.removeChild(tempTextArea);
                                        });
                                    })(codeDiv);

                                    languageDiv.textContent = language;
                                    languageAndCopyButton.appendChild(languageDiv);
                                    languageAndCopyButton.appendChild(copyBtn);
                                    newPreTag.appendChild(languageAndCopyButton);
                                    newPreTag.appendChild(codeDiv);
                                    newPreTag.className = "code-block";

                                    var lastChild = receivedMessageTextContainer.lastChild;
                                    if (lastChild) {
                                        receivedMessageTextContainer.insertBefore(newPreTag, lastChild);
                                    } else {
                                        receivedMessageTextContainer.appendChild(newPreTag);
                                    }
                                } else {
                                    inCode = false;
                                    language = "";
                                    languageEntered = false;
                                    line = "";
                                }
                            }

                            if (inCode) {
                                if (!languageEntered) {
                                    if (content === "\n") {
                                        languageDiv.textContent = language.replace("`", "");
                                        languageEntered = true;
                                    } else {
                                        language += content;
                                    }
                                    continue;
                                }
                                if (content !== "`") {
                                    codeDiv.textContent += content;
                                }
                            } else {
                                if (isNewLine) {
                                    if (lastPTag && lastPTag.textContent.replace(/`/g, "") !== "") {
                                        lastPTag.textContent = lastPTag.textContent.replace(/`/g, "");
                                    }
                                    lastPTag = document.createElement("p");
                                    receivedMessageTextContainer.appendChild(lastPTag);
                                    line = "";
                                } else {
                                    if (lastPTag) {
                                        lastPTag.textContent += content;
                                    } else {
                                        lastPTag = document.createElement("p");
                                        lastPTag.textContent = content;
                                        receivedMessageTextContainer.appendChild(lastPTag);
                                    }
                                }
                            }
                        }
                        //fullMessage += contents;
                        //receivedMessageTextContainer.textContent += contents;
                        chatMessages.scrollTop = chatMessages.scrollHeight;
                    }
                } catch (e) {
                    // JSON 解析错误，忽略并继续缓冲
                }
            }
        }
    };

    xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
            if (xhr.status === 200) {
                messageHistory.push({
                    role: "assistant",
                    content: fullMessage,
                });
            } else {
                console.error("Error:", xhr.statusText);
            }
        }
    };

    // 设置请求体并发送请求
    var requestBody = JSON.stringify({
        model: llm_model,
        stream: true, // 注意：如果服务器不支持stream为true的处理，这里可能需要调整
        messages: messageHistory,
    });
    xhr.send(requestBody);
}


function fetchModels() {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'http://192.168.193.215:11434/api/tags', true);
    xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
            if (xhr.status === 200) {
                try {
                    var data = JSON.parse(xhr.responseText);
                    var models = data.models || [];
                    if (Object.prototype.toString.call(models) === '[object Array]') {
                        for (var i = 0; i < models.length; i++) {
                            var model = models[i];
                            var modelName = model.name;
                            var option = document.createElement('option');
                            option.value = modelName;
                            option.textContent = modelName;
                            select.appendChild(option);
                        }
                    } else {
                        console.error('The "models" property in the response is not an array:', models);
                    }
                } catch (error) {
                    console.error('Error fetching models:', error);
                }
            } else {
                console.error('HTTP error! status: ' + xhr.status);
            }
        }
    };
    xhr.send();
}

window.addEventListener('load', fetchModels);
document.getElementById('tool-button').addEventListener('click', function () {
    window.location.href = '/doc';
});